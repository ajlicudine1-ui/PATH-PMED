import {
    supabaseAdmin
} from "../lib/supabase.js";

import {
    requireAuth,
    canManageOffice
} from "../lib/requireAuth.js";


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
            String(value ?? "").trim();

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

        sections.push(activity.teams);
    }

    const personnel =
        (activity.activity_personnel || [])
            .map(item => item.personnel)
            .filter(Boolean);

    return {
        ...activity,

        team_ids:
            sections.map(section => section.id),

        personnel_ids:
            personnel.map(person => person.id),

        sections,

        personnel
    };
}


// ==========================================
// API HANDLER
// ==========================================

export default async function handler(req, res) {

    // ==========================================
    // GET ACTIVITIES - PUBLIC
    // ==========================================

    if (req.method === "GET") {

        try {

            const {
                start,
                end
            } = req.query;


            let query =
                supabaseAdmin
                    .from("calendar_activities")
                    .select(ACTIVITY_SELECT)
                    .order(
                        "activity_date",
                        {
                            ascending: true
                        }
                    );


            // ==========================================
            // DATE RANGE OVERLAP
            // ==========================================
            // Example:
            // Activity: Aug 30 -> Sep 3
            // Calendar: Sep 1 -> Sep 30
            //
            // The activity must still be returned
            // because it overlaps September.

            if (end) {

                query =
                    query.lte(
                        "activity_date",
                        end
                    );
            }


            if (start) {

                query =
                    query.gte(
                        "end_date",
                        start
                    );
            }


            const {
                data,
                error
            } =
                await query;


            if (error) {
                throw error;
            }


            // ==========================================
            // FORMAT ACTIVITIES
            // ==========================================

            const activities =
                (data || []).map(
                    formatActivity
                );


            return res
                .status(200)
                .json(activities);


        } catch (error) {

            console.error(
                "GET activities error:",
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
    // CREATE ACTIVITY
    // ADMIN AND SECTION EDITOR
    // ==========================================

    if (req.method === "POST") {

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


            const {
                title,
                activityDate,
                endDate,
                teamId,
                teamIds,
                personnelIds,
                description,
                venue,
                remarks
            } = req.body || {};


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

                            : teamId

                                ? [teamId]

                                : []
                    );


                selectedPersonnelIds =
                    normalizeIds(
                        personnelIds === undefined
                            ? []
                            : personnelIds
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
            // CHECK OFFICE PERMISSION
            // ==========================================

            if (
                ["section_editor", "office_head"].includes(auth.profile.role)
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
                                "You can only create activities for your assigned office."
                        });
                }

            } else if (
                auth.profile.role !== "admin"
            ) {

                return res
                    .status(403)
                    .json({
                        error:
                            "Insufficient permissions."
                    });
            }


            // ==========================================
            // CLEAN ACTIVITY VALUES
            // ==========================================

            const cleanTitle =
                String(title || "")
                    .trim();


            const cleanDate =
                String(activityDate || "")
                    .trim();


            const cleanEndDate =
                String(endDate || "")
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

            const officeRestriction =
                ["section_editor", "office_head"].includes(auth.profile.role)

                    ? String(auth.profile.team_id)

                    : null;


            // ==========================================
            // SAVE ACTIVITY, SECTIONS AND PERSONNEL
            // ==========================================
            // Uses the Supabase database function
            // to save everything in one transaction.

            const {
                data: activityId,
                error: saveError
            } =
                await supabaseAdmin
                    .rpc(
                        "path_save_activity",
                        {
                            p_id:
                                null,

                            p_title:
                                cleanTitle,

                            p_start:
                                cleanDate,

                            p_end:
                                cleanEndDate,

                            p_description:
                                cleanNullableValue(
                                    description
                                ),

                            p_teams:
                                selectedTeamIds,

                            p_people:
                                selectedPersonnelIds,

                            p_office:
                                officeRestriction,

                            p_venue:
                                cleanNullableValue(venue),

                            p_remarks:
                                cleanNullableValue(remarks),

                            p_status:
                                "Scheduled",

                            p_user:
                                auth.user.id
                        }
                    );


            if (saveError) {

                if (
                    saveError.message.includes(
                        "Office access denied"
                    )
                ) {

                    return res
                        .status(403)
                        .json({
                            error:
                                saveError.message
                        });
                }


                if (
                    saveError.message.includes(
                        "Personnel outside selected sections"
                    ) ||

                    saveError.code === "23503" ||

                    saveError.code === "22007" ||

                    saveError.code === "22008"
                ) {

                    return res
                        .status(400)
                        .json({
                            error:
                                "Invalid dates, sections, or personnel selections."
                        });
                }


                throw saveError;
            }


            // ==========================================
            // RETRIEVE CREATED ACTIVITY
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
                        activityId
                    )
                    .single();


            if (error) {
                throw error;
            }


            // ==========================================
            // RETURN CREATED ACTIVITY
            // ==========================================

            return res
                .status(201)
                .json(
                    formatActivity(data)
                );


        } catch (error) {

            console.error(
                "POST activity error:",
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
                "Method not allowed"
        });
}