import { supabaseAdmin } from "../lib/supabase.js";

// Authenticated identity and role, resolved server-side (never from localStorage).
export default async function handler(req, res) {
    if (req.method !== "GET") {
        res.setHeader("Allow", "GET");
        return res.status(405).json({ error: "Method not allowed." });
    }
    res.setHeader("Cache-Control", "no-store");
    const authorization = req.headers.authorization || "";
    if (!authorization.startsWith("Bearer ")) {
        return res.status(401).json({ error: "Unauthorized." });
    }
    const token = authorization.slice(7).trim();
    if (!token) return res.status(401).json({ error: "Unauthorized." });
    try {
        const { data: userData, error: userError } = await supabaseAdmin.auth.getUser(token);
        if (userError || !userData?.user) {
            return res.status(401).json({ error: "Invalid or expired session." });
        }
        const { data: profile, error: profileError } = await supabaseAdmin
            .from("profiles")
            .select("role, team_id")
            .eq("id", userData.user.id)
            .single();
        if (profileError || !profile) {
            console.error("Profile lookup failed:", profileError?.message);
            return res.status(403).json({ error: "Account permissions unavailable." });
        }
        const role = String(profile.role || "viewer").trim().toLowerCase();
        if (!["admin", "office_head", "viewer"].includes(role)) {
            return res.status(403).json({ error: "Unrecognized account role." });
        }
        return res.status(200).json({ role, team_id: profile.team_id });
    } catch (error) {
        console.error("Profile verification error:", error);
        return res.status(500).json({ error: "Unable to verify permissions." });
    }
}
