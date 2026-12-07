import {
    supabaseAdmin
} from "../lib/supabase.js";

import {
    requireAuth
} from "../lib/requireAuth.js";


// ==========================================
// ACTIVITY HISTORY API
// ==========================================

export default async function handler(req, res) {

    res.setHeader("Cache-Control", "private, no-store");

    if (req.method !== "GET") {
        res.setHeader("Allow", "GET");
        return res.status(405).json({
            error: "Method not allowed."
        });
    }

    try {

        // ==========================================
        // VERIFY AUTHENTICATION AND ROLE
        // ==========================================

        const auth = await requireAuth(req);

        if (auth.error || !auth.profile) {
            return res.status(401).json({
                error: "Authentication required."
            });
        }

        if (!["admin", "section_editor", "office_head"].includes(auth.profile.role)) {
            return res.status(403).json({
                error: "Insufficient permissions."
            });
        }

        // ==========================================
        // VALIDATE ACTIVITY ID
        // ==========================================

        const { activityId } = req.query;

        if (typeof activityId !== "string" ||
            !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(activityId)) {
            return res.status(400).json({
                error: "A valid activity ID is required."
            });
        }

        // ==========================================
        // VERIFY ACTIVITY EXISTS
        // ==========================================

        const { data: activity, error: activityError } =
            await supabaseAdmin
                .from("calendar_activities")
                .select("id")
                .eq("id", activityId)
                .maybeSingle();

        if (activityError) {
            throw activityError;
        }

        if (!activity) {
            return res.status(404).json({
                error: "Activity not found."
            });
        }

        // ==========================================
        // RETRIEVE ACTIVITY HISTORY
        // ==========================================

        const { data, error } = await supabaseAdmin
            .from("activity_history")
            .select(`
                id,
                activity_id,
                action,
                old_start_date,
                old_end_date,
                new_start_date,
                new_end_date,
                old_status,
                new_status,
                old_venue,
                new_venue,
                remarks,
                changed_by,
                created_at
            `)
            .eq("activity_id", activityId)
            .order("created_at", { ascending: false })
            .order("id", { ascending: false });

        if (error) {
            throw error;
        }

        // ==========================================
        // RESOLVE RESPONSIBLE USER NAMES
        // ==========================================

        const history = data || [];
        const actorIds = [...new Set(history.map(item => item.changed_by).filter(Boolean))];
        const names = new Map();

        if (actorIds.length > 0) {
            const { data: profiles, error: profileError } = await supabaseAdmin
                .from("profiles")
                .select("id, full_name")
                .in("id", actorIds);

            if (profileError) {
                throw profileError;
            }

            for (const profile of profiles || []) {
                names.set(profile.id, profile.full_name);
            }
        }

        return res.status(200).json(history.map(item => ({
            ...item,
            changed_by_name: names.get(item.changed_by) || null
        })));

    } catch (error) {

        console.error("GET activity history error:", error);

        return res.status(500).json({
            error: "Unable to retrieve activity history."
        });
    }
}
