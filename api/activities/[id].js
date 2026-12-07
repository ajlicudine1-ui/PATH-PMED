import {
    supabaseAdmin
} from "../../lib/supabase.js";

import {
    requireAuth,
    canManageOffice,
    isSectionEditor
} from "../../lib/requireAuth.js";


// ==========================================
// ACTIVITY SELECT FIELDS
// ==========================================

const ACTIVITY_SELECT = `
    id,
    title,
    activity_date,
    end_date,
    description,
    team_id,
    created_at,
    updated_at,
    venue,
    status,
    original_start_date,
    original_end_date,
    teams!calendar_activities_team_id_fkey(
        id,
        code,
        name
    ),
    activity_sections!activity_sections_activity_id_fkey(
        team_id,
        teams!activity_sections_team_id_fkey(
            id,
            code,
            name
        )
    ),
    activity_personnel!activity_personnel_activity_id_fkey(
        personnel_id,
        personnel!activity_personnel_personnel_id_fkey(
            id,
            full_name,
            designation,
            employment_status
        )
    )
`;


// ==========================================
// CLEAN NULLABLE VALUE
// ==========================================

function cleanNullableValue(value) {

    const cleanValue =
        String(value ?? "")
            .trim();

    return cleanValue || null;
}


// ==========================================
// NORMALIZE MULTIPLE IDS
// ==========================================

function normalizeIds(values) {

    if (!Array.isArray(values)) {

        throw new Error(
            "Selections must be provided as an array."
        );
    }

    const normalizedIds = values.map(value => {

        const id =
            String(value ?? "")
                .trim();

        if (
            !/^[1-9]\d*$/.test(id) ||
            BigInt(id) > 9223372036854775807n
        ) {

            throw new Error(
                "Invalid section or personnel ID."
            );
        }

        return id;
    });

    return [...new Set(normalizedIds)];
}


// ==========================================
// FORMAT ACTIVITY RESPONSE
// ==========================================

function formatActivity(activity) {

    const sections =
        (activity.activity_sections || [])
            .map(item => item.teams)
            .filter(Boolean);


    // Preserve compatibility with old activities.

    if (
        sections.length === 0 &&
        activity.teams
    ) {

        sections.push(
            activity.teams
        );
    }


    const personnel =
        (activity.activity_personnel || [])
            .map(item => item.personnel)
            .filter(Boolean);


    return {

        ...activity,

        team_ids:
            sections.map(
                section => section.id
            ),

        personnel_ids:
            personnel.map(
                person => person.id
            ),

        sections,

        personnel

    };
}


// ==========================================
// CHECK ACTIVITY PERMISSION
// ==========================================

function canManageActivity(auth, activity) {

    if (
        auth?.error ||
        !auth?.profile ||
        !activity
    ) {

        return false;
    }


    // Administrators can manage all activities.

    if (
        auth.profile.role === "admin"
    ) {

        return true;
    }


    // Section Editors can only manage activities
    // exclusively assigned to their own office.

    if (
        isSectionEditor(auth)
    ) {

        if (
            !canManageOffice(
                auth,
                activity.team_id
            )
        ) {

            return false;
        }


        const sectionIds =
            (activity.activity_sections || [])
                .map(item =>
                    String(item.team_id)
                );


        const assignedOffice =
            String(
                auth.profile.team_id
            );


        return (
            sectionIds.length === 0 ||

            (
                sectionIds.length === 1 &&
                sectionIds[0] === assignedOffice
            )
        );
    }


    return false;
}


// ==========================================
// API HANDLER
// ==========================================

export default async function handler(req, res) {

    const {
        id
    } = req.query;


    // ==========================================
    // VALIDATE ACTIVITY ID
    // ==========================================

    if (
        typeof id !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
    ) {

        return res
            .status(400)
            .json({
                error:
                    "A valid activity ID is required."
            });
    }


    // ==========================================
    // GET ONE ACTIVITY - PUBLIC
    // ==========================================

    if (req.method === "GET") {

        try {

            const {
                data,
                error
            } =
                await supabaseAdmin
                    .from("calendar_activities")
                    .select(ACTIVITY_SELECT)
                    .eq(
                        "id",
                        id
                    )
                    .maybeSingle();


            if (error) {

                throw error;
            }


            if (!data) {

                return res
                    .status(404)
                    .json({
                        error:
                            "Activity not found."
                    });
            }


            // ==========================================
            // RETURN FORMATTED ACTIVITY
            // ==========================================

            return res
                .status(200)
                .json(
                    formatActivity(data)
                );


        } catch (error) {

            console.error(
                "GET activity error:",
                error
            );


            return res
                .status(500)
                .json({
                    error:
                        error.message
                });
        }
    }


    // ==========================================
    // UPDATE ACTIVITY
    // ADMIN AND SECTION EDITOR
    // ==========================================

    if (req.method === "PUT") {

        try {

            const auth =
                await requireAuth(req);


            if (auth.error) {

                return res
                    .status(401)
                    .json({
                        error:
                            auth.error
                    });
            }


            // ==========================================
            // GET CURRENT ACTIVITY
            // ==========================================

            const {
                data: currentActivity,
                error: lookupError
            } =
                await supabaseAdmin
                    .from("calendar_activities")
                    .select(ACTIVITY_SELECT + ", remarks")
                    .eq(
                        "id",
                        id
                    )
                    .maybeSingle();


            if (lookupError) {

                throw lookupError;
            }


            if (!currentActivity) {

                return res
                    .status(404)
                    .json({
                        error:
                            "Activity not found."
                    });
            }


            // ==========================================
            // CHECK CURRENT ACTIVITY PERMISSION
            // ==========================================

            if (
                !canManageActivity(
                    auth,
                    currentActivity
                )
            ) {

                return res
                    .status(403)
                    .json({
                        error:
                            "You cannot edit activities outside your assigned office."
                    });
            }


            // ==========================================
            // GET REQUEST VALUES
            // ==========================================

            const {
                title,
                activityDate,
                endDate,
                teamId,
                teamIds,
                personnelIds,
                description,
                venue,
                remarks,
                status
            } = req.body || {};


            // ==========================================
            // GET EXISTING SELECTIONS
            // ==========================================

            const existingActivity =
                formatActivity(
                    currentActivity
                );


            // ==========================================
            // NORMALIZE SECTION AND PERSONNEL IDS
            // ==========================================

            let selectedTeamIds;
            let selectedPersonnelIds;


            try {

                selectedTeamIds =
                    normalizeIds(

                        teamIds !== undefined

                            ? teamIds

                            : teamId !== undefined

                                ? (
                                    teamId
                                        ? [teamId]
                                        : []
                                )

                                : existingActivity.team_ids
                    );


                selectedPersonnelIds =
                    normalizeIds(

                        personnelIds !== undefined

                            ? personnelIds

                            : existingActivity.personnel_ids
                    );


            } catch (error) {

                return res
                    .status(400)
                    .json({
                        error:
                            error.message
                    });
            }


            // ==========================================
            // CHECK DESTINATION OFFICE
            // ==========================================

            if (
                isSectionEditor(auth)
            ) {

                if (
                    selectedTeamIds.length !== 1 ||

                    !canManageOffice(
                        auth,
                        selectedTeamIds[0]
                    )
                ) {

                    return res
                        .status(403)
                        .json({
                            error:
                                "You can only assign activities to your own office."
                        });
                }
            }


            // ==========================================
            // CLEAN ACTIVITY VALUES
            // ==========================================

            const cleanTitle =
                String(title === undefined ? currentActivity.title : title || "")
                    .trim();


            const cleanDate =
                String(activityDate === undefined ? currentActivity.activity_date : activityDate || "")
                    .trim();


            const cleanEndDate =
                String(endDate === undefined ? currentActivity.end_date : endDate || "")
                    .trim();


            // ==========================================
            // REQUIRED FIELDS
            // ==========================================

            if (
                !cleanTitle ||
                !cleanDate ||
                !cleanEndDate
            ) {

                return res
                    .status(400)
                    .json({
                        error:
                            "Activity title, start date, and end date are required."
                    });
            }


            // ==========================================
            // VALIDATE DATE FORMAT
            // ==========================================

            const datePattern =
                /^\d{4}-\d{2}-\d{2}$/;


            if (
                !datePattern.test(cleanDate) ||
                !datePattern.test(cleanEndDate)
            ) {

                return res
                    .status(400)
                    .json({
                        error:
                            "Invalid activity date format."
                    });
            }


            // ==========================================
            // VALIDATE DATE RANGE
            // ==========================================

            if (
                cleanEndDate <
                cleanDate
            ) {

                return res
                    .status(400)
                    .json({
                        error:
                            "End date cannot be earlier than start date."
                    });
            }


            // ==========================================
            // DETERMINE SECTION EDITOR RESTRICTION
            // ==========================================

            // ==========================================
            // VALIDATE STATUS AND RESCHEDULING REMARKS
            // ==========================================

            const cleanStatus =
                status === undefined
                    ? currentActivity.status
                    : status;

            const cleanRemarks =
                cleanNullableValue(remarks);

            const datesChanged =
                cleanDate !== currentActivity.activity_date ||
                cleanEndDate !== currentActivity.end_date;

            const statusChanged =
                cleanStatus !== currentActivity.status;

            if (!["Scheduled", "Rescheduled", "Completed", "Cancelled", "Postponed"].includes(cleanStatus)) {
                return res.status(400).json({
                    error: "Invalid activity status."
                });
            }

            if ((datesChanged || (statusChanged && ["Cancelled", "Postponed"].includes(cleanStatus))) && !cleanRemarks) {
                return res.status(400).json({
                    error: "Remarks are required for this change."
                });
            }

            if (!datesChanged && statusChanged && cleanStatus === "Rescheduled") {
                return res.status(400).json({
                    error: "New schedule dates are required."
                });
            }


            const officeRestriction =
                isSectionEditor(auth)

                    ? String(
                        auth.profile.team_id
                    )

                    : null;


            // ==========================================
            // UPDATE ACTIVITY, SECTIONS AND PERSONNEL
            // ==========================================
            // All changes are saved in one transaction.

            const {
                data: updatedActivityId,
                error: updateError
            } =
                await supabaseAdmin
                    .rpc(
                        "path_save_activity",
                        {

                            p_id:
                                id,

                            p_title:
                                cleanTitle,

                            p_start:
                                cleanDate,

                            p_end:
                                cleanEndDate,

                            p_description:
                                cleanNullableValue(
                                    description === undefined
                                        ? currentActivity.description
                                        : description
                                ),

                            p_teams:
                                selectedTeamIds,

                            p_people:
                                selectedPersonnelIds,

                            p_office:
                                officeRestriction,

                            p_venue:
                                cleanNullableValue(venue === undefined ? currentActivity.venue : venue),

                            p_remarks:
                                datesChanged || statusChanged || remarks !== undefined
                                    ? cleanRemarks
                                    : currentActivity.remarks,

                            p_status:
                                cleanStatus,

                            p_user:
                                auth.user.id

                        }
                    );


            // ==========================================
            // HANDLE UPDATE ERRORS
            // ==========================================

            if (updateError) {

                if (
                    updateError.message.includes(
                        "Office access denied"
                    )
                ) {

                    return res
                        .status(403)
                        .json({
                            error:
                                updateError.message
                        });
                }


                if (
                    updateError.message.includes(
                        "Activity not found"
                    )
                ) {

                    return res
                        .status(404)
                        .json({
                            error:
                                "Activity not found."
                        });
                }


                if (["Remarks are required", "New schedule dates are required", "Invalid activity status"].some(message => updateError.message.includes(message))) {
                    return res.status(400).json({
                        error: updateError.message
                    });
                }

                if (
                    updateError.message.includes(
                        "Personnel outside selected sections"
                    ) ||

                    updateError.code === "23503" ||

                    updateError.code === "22007" ||

                    updateError.code === "22008"
                ) {

                    return res
                        .status(400)
                        .json({
                            error:
                                "Invalid dates, sections, or personnel selections."
                        });
                }


                throw updateError;
            }


            // ==========================================
            // RETRIEVE UPDATED ACTIVITY
            // ==========================================

            const {
                data,
                error
            } =
                await supabaseAdmin
                    .from("calendar_activities")
                    .select(ACTIVITY_SELECT)
                    .eq(
                        "id",
                        updatedActivityId
                    )
                    .single();


            if (error) {

                throw error;
            }


            // ==========================================
            // RETURN UPDATED ACTIVITY
            // ==========================================

            return res
                .status(200)
                .json(
                    formatActivity(data)
                );


        } catch (error) {

            console.error(
                "PUT activity error:",
                error
            );


            return res
                .status(500)
                .json({
                    error:
                        error.message
                });
        }
    }


    // ==========================================
    // DELETE ACTIVITY
    // ADMIN AND SECTION EDITOR
    // ==========================================

    if (req.method === "DELETE") {

        try {

            const auth =
                await requireAuth(req);


            if (auth.error) {

                return res
                    .status(401)
                    .json({
                        error:
                            auth.error
                    });
            }


            // ==========================================
            // GET CURRENT ACTIVITY
            // ==========================================

            const {
                data: currentActivity,
                error: lookupError
            } =
                await supabaseAdmin
                    .from("calendar_activities")
                    .select(`
                        id,
                        team_id,
                        activity_sections!activity_sections_activity_id_fkey(
                            team_id
                        )
                    `)
                    .eq(
                        "id",
                        id
                    )
                    .maybeSingle();


            if (lookupError) {

                throw lookupError;
            }


            if (!currentActivity) {

                return res
                    .status(404)
                    .json({
                        error:
                            "Activity not found."
                    });
            }


            // ==========================================
            // CHECK DELETE PERMISSION
            // ==========================================

            if (
                !canManageActivity(
                    auth,
                    currentActivity
                )
            ) {

                return res
                    .status(403)
                    .json({
                        error:
                            "You cannot delete activities outside your assigned office."
                    });
            }


            // ==========================================
            // DELETE ACTIVITY
            // ==========================================
            // Related sections and personnel are
            // automatically deleted by ON DELETE CASCADE.
            //
            // Actual personnel and team records
            // will not be deleted.

            let deleteQuery =
                supabaseAdmin
                    .from("calendar_activities")
                    .delete()
                    .eq(
                        "id",
                        id
                    );


            // ==========================================
            // PROTECT SECTION EDITOR DELETE
            // ==========================================

            if (
                isSectionEditor(auth)
            ) {

                deleteQuery =
                    deleteQuery.eq(

                        "team_id",

                        auth.profile.team_id

                    );
            }


            const {
                data: deletedActivity,
                error
            } =
                await deleteQuery
                    .select("id")
                    .maybeSingle();


            if (error) {

                throw error;
            }


            if (!deletedActivity) {

                return res
                    .status(409)
                    .json({
                        error:
                            "Activity could not be deleted. Its office may have changed."
                    });
            }


            // ==========================================
            // RETURN SUCCESS
            // ==========================================

            return res
                .status(200)
                .json({

                    success:
                        true

                });


        } catch (error) {

            console.error(
                "DELETE activity error:",
                error
            );


            return res
                .status(500)
                .json({
                    error:
                        error.message
                });
        }
    }


    // ==========================================
    // METHOD NOT ALLOWED
    // ==========================================

    return res
        .status(405)
        .json({
            error:
                "Method not allowed."
        });
}