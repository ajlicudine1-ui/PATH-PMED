import {
    supabaseAdmin
} from "./supabase.js";

// ============================================
// SECTION EDITOR ROLE (LEGACY COMPATIBILITY)
// ============================================

function isSectionEditorRole(role) {
    return ["section_editor", "office_head"].includes(role);
}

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

        if (role !== "admin" && !isSectionEditorRole(role)) {
            return {
                user: null,
                profile: null,
                error: "Insufficient permissions."
            };
        }

        if (isSectionEditorRole(role) && profile.team_id == null) {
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
// SECTION EDITOR ACCESS
// ============================================

export function isSectionEditor(auth) {
    return (
        !auth?.error &&
        isSectionEditorRole(auth?.profile?.role) &&
        auth.profile.team_id != null
    );
}

// ============================================
// CHECK OFFICE ACCESS
// ============================================

export function canManageOffice(auth, teamId) {
    if (auth?.error || !auth?.profile) {
        return false;
    }

    if (isAdmin(auth)) {
        return true;
    }

    if (isSectionEditor(auth)) {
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
