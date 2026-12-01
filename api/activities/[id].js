import {
    supabaseAdmin
} from "../../lib/supabase.js";

import {
    requireAuth,
    canManageOffice
} from "../../lib/requireAuth.js";


function cleanNullableValue(value) {

    const cleanValue =
        String(value || "")
            .trim();

    return cleanValue || null;
}


export default async function handler(req, res) {

    const {
        id
    } = req.query;


    if (!id) {

        return res
            .status(400)
            .json({
                error:
                    "Activity ID is required."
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
                    .select(`
                        id,
                        title,
                        activity_date,
                        end_date,
                        description,
                        team_id,
                        created_at,
                        updated_at,
                        teams (
                            id,
                            code,
                            name
                        )
                    `)
                    .eq(
                        "id",
                        id
                    )
                    .maybeSingle();


            if (error) {
                throw error;
            }

            if (!data) {
                return res.status(404).json({
                    error: "Activity not found."
                });
            }


            return res
                .status(200)
                .json(data);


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
    // UPDATE ACTIVITY - ADMIN AND OFFICE HEAD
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
            // CHECK CURRENT ACTIVITY'S OFFICE
            // ==========================================

            const {
                data: currentActivity,
                error: lookupError
            } = await supabaseAdmin
                .from("calendar_activities")
                .select("id, team_id")
                .eq("id", id)
                .maybeSingle();

            if (lookupError) {
                throw lookupError;
            }

            if (!currentActivity) {
                return res.status(404).json({
                    error: "Activity not found."
                });
            }

            if (!canManageOffice(auth, currentActivity.team_id)) {
                return res.status(403).json({
                    error: "You cannot edit activities in this office."
                });
            }


            const {
                title,
                activityDate,
                endDate,
                teamId,
                description
            } = req.body || {};

            const targetTeamId = cleanNullableValue(teamId);

            // Check the destination office too, so an Office Head
            // cannot transfer an activity to another office.
            if (!canManageOffice(auth, targetTeamId)) {
                return res.status(403).json({
                    error: "You cannot move activities to this office."
                });
            }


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
            // UPDATE ACTIVITY
            // ==========================================

            let updateQuery = supabaseAdmin
                .from("calendar_activities")
                .update({
                    title: cleanTitle,
                    activity_date: cleanDate,
                    end_date: cleanEndDate,
                    team_id: targetTeamId,
                    description: cleanNullableValue(description),
                    updated_at: new Date().toISOString()
                })
                .eq("id", id);

            // Scope the write itself, not only the prior read.
            if (auth.profile?.role === "office_head") {
                updateQuery = updateQuery.eq(
                    "team_id",
                    auth.profile.team_id
                );
            }

            const {
                data,
                error
            } = await updateQuery
                .select(`
                    id,
                    title,
                    activity_date,
                    end_date,
                    description,
                    team_id,
                    created_at,
                    updated_at,
                    teams (
                        id,
                        code,
                        name
                    )
                `)
                .maybeSingle();


            if (error) {
                throw error;
            }

            if (!data) {
                return res.status(409).json({
                    error: "Activity could not be updated. Its office may have changed."
                });
            }


            return res
                .status(200)
                .json(data);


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
    // DELETE ACTIVITY - ADMIN AND OFFICE HEAD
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
            // CHECK CURRENT ACTIVITY'S OFFICE
            // ==========================================

            const {
                data: currentActivity,
                error: lookupError
            } = await supabaseAdmin
                .from("calendar_activities")
                .select("id, team_id")
                .eq("id", id)
                .maybeSingle();

            if (lookupError) {
                throw lookupError;
            }

            if (!currentActivity) {
                return res.status(404).json({
                    error: "Activity not found."
                });
            }

            if (!canManageOffice(auth, currentActivity.team_id)) {
                return res.status(403).json({
                    error: "You cannot delete activities in this office."
                });
            }


            let deleteQuery = supabaseAdmin
                .from("calendar_activities")
                .delete()
                .eq("id", id);

            // Protect the write if the activity was reassigned.
            if (auth.profile?.role === "office_head") {
                deleteQuery = deleteQuery.eq(
                    "team_id",
                    auth.profile.team_id
                );
            }

            const {
                data: deletedActivity,
                error
            } = await deleteQuery
                .select("id")
                .maybeSingle();


            if (error) {
                throw error;
            }

            if (!deletedActivity) {
                return res.status(409).json({
                    error: "Activity could not be deleted. Its office may have changed."
                });
            }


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
                "Method not allowed"
        });
}
