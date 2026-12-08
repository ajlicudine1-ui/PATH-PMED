import { supabaseAdmin } from "../lib/supabase.js";
import { requireAuth, isAdmin } from "../lib/requireAuth.js";

export default async function handler(req, res) {
    res.setHeader("Cache-Control", "no-store");
    if (req.method !== "DELETE") {
        res.setHeader("Allow", "DELETE");
        return res.status(405).json({ error: "Method not allowed." });
    }
    try {
        const auth = await requireAuth(req);
        if (auth.error) return res.status(401).json({ error: auth.error });
        if (!isAdmin(auth)) return res.status(403).json({ error: "Administrator access required." });
        const { teamId, personnelId } = req.query || {};
        if (typeof teamId !== "string" || !teamId.trim() || typeof personnelId !== "string" || !personnelId.trim()) {
            return res.status(400).json({ error: "Team and personnel IDs are required." });
        }
        const { error, count } = await supabaseAdmin.from("assignments")
            .delete({ count: "exact" }).eq("team_id", teamId).eq("personnel_id", personnelId);
        if (error) throw error;
        return res.status(200).json({ message: "Personnel removed from this section.", removedAssignments: count });
    } catch (error) {
        console.error("Remove personnel error:", error);
        return res.status(500).json({ error: "Unable to remove personnel from this section." });
    }
}
