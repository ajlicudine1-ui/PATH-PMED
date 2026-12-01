
import {
    supabaseAdmin
} from "./supabase.js";

// ============================================
// REQUIRE AUTHENTICATED USER
// ============================================

export async function requireAuth(req) {
    const authorization =
        req.headers.authorization || "";

    if (!authorization.startsWith("Bearer ")) {
        return {
            user: null,
            profile: null,
            error: "Unauthorized."
        };
    }

    const token = authorization.slice(7).trim();

    if (!token) {
        return {
            user: null,
            profile: null,
            error: "Unauthorized."  
        };
    }

    try {
        const {
            data: userData,
            error: userError
        } = await supabaseAdmin.auth.getUser(token);

        if (userError || !userData?.user) {
            return {
                user: null,
                profile: null,
                error: "Invalid or expired session."
            };
        }

        const {
            data: profile,
            error: profileError
        } = await supabaseAdmin
            .from("profiles")
            .select("id, full_name, role, team_id")
            .eq("id", userData.user.id)
            .single();

        // ============================================
        // DEBUG PROFILE LOOKUP
        // ============================================

        console.log(
            "Authenticated user ID:",
            userData.user.id
        );

        console.log(
            "Profile lookup result:",
            {
                found: Boolean(profile),
                errorCode: profileError?.code,
                errorMessage: profileError?.message
            }
        );

        if (profileError || !profile) {
            return {
                user: null,
                profile: null,
                error: "User profile not found."
            };
        }

        const role = String(profile.role || "")
            .trim()
            .toLowerCase();

        if (!["admin", "office_head"].includes(role)) {
            return {
                user: null,
                profile: null,
                error: "Insufficient permissions."
            };
        }

        if (role === "office_head" && profile.team_id == null) {
            return {
                user: null,
                profile: null,
                error: "No office assigned to this account."
            };
        }

        return {
            user: userData.user,
            profile: {
                ...profile,
                role
            },
            error: null
        };

    } catch (error) {
        console.error("Authentication error:", error);

        return {
            user: null,
            profile: null,
            error: "Authentication failed."
        };
    }
}

// ============================================
// CHECK OFFICE ACCESS
// ============================================

export function canManageOffice(auth, teamId) {
    if (auth?.error || !auth?.profile) {
        return false;
    }

    if (auth.profile.role === "admin") {
        return true;
    }

    if (auth.profile.role === "office_head") {
        return (
            auth.profile.team_id != null &&
            teamId != null &&
            String(auth.profile.team_id) === String(teamId)
        );
    }

    return false;
}

// ============================================
// ADMIN-ONLY ACCESS
// ============================================

export function isAdmin(auth) {
    return (
        !auth?.error &&
        auth?.profile?.role === "admin"
    );
}
