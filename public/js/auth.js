// ============================================
// PATH - MANAGEMENT AUTH GUARD
// ============================================
const PATH_SUPABASE_URL = "https://ccvmgrwtxzhvgscjhqqj.supabase.co";
const PATH_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_sugs8pHalzzKSKu33TfgmA_5Tx_OM0-";
const pathSupabase =
    window.supabase.createClient(
        PATH_SUPABASE_URL,
        PATH_SUPABASE_PUBLISHABLE_KEY,
        {
            auth: {
                persistSession: true,
                autoRefreshToken: true,
                detectSessionInUrl: true
            }
        }
    );
const logoutBtn = document.getElementById("logoutBtn");
let pathVerifiedProfile = null;
let pathAuthGeneration = 0;
let pathRefreshPromise = null;
let pathRedirecting = false;



// ============================================
// GET CURRENT MANAGEMENT SESSION
// ============================================

async function getAdminSession() {
    const { data, error } = await pathSupabase.auth.getSession();
    if (error) {
        console.error("Session error:", error);
        return null;
    }
    return data?.session || null;
}


// ============================================
// REFRESH SESSION
// ============================================

async function refreshAdminSession() {
    if (!pathRefreshPromise) {
        pathRefreshPromise = (async () => {
            try {
                const { data, error } = await pathSupabase.auth.refreshSession();
                if (error) throw error;
                return data?.session || null;
            } catch (error) {
                console.error("Session refresh error:", error);
                return null;
            }
        })().finally(() => {
            pathRefreshPromise = null;
        });
    }
    return pathRefreshPromise;
}


// ============================================
// CLEAR VERIFIED PERMISSIONS
// ============================================

function pathClearPermissions() {
    pathAuthGeneration++;
    pathVerifiedProfile = null;
    document.body.classList.remove("auth-ready");
}


// ============================================
// REDIRECT TO LOGIN
// ============================================

async function redirectAdminToLogin() {
    pathClearPermissions();
    if (pathRedirecting) return;
    pathRedirecting = true;
    try {
        await pathSupabase.auth.signOut();
    }
    catch (error) {
        console.error("Sign out error:", error);
    }
    window.location.replace("/login.html");
}


// ============================================
// GET ACCESS TOKEN
// ============================================

async function getAdminAccessToken() {
    let session = await getAdminSession();
    if (session && (!session.expires_at || Number(session.expires_at) - Date.now() / 1000 <= 60)) {
        session = await refreshAdminSession();
    }
    if (!session?.access_token) {
        await redirectAdminToLogin();
        throw new Error("Session expired. Please sign in again.");
    }
    return session.access_token;
}


// ============================================
// BUILD AUTH HEADERS
// ============================================

async function getAdminAuthHeaders(includeJson = true) {
    const accessToken =
        await getAdminAccessToken();

    const headers = {
        Authorization:
            `Bearer ${accessToken}`
    };
    if (includeJson) {
        headers["Content-Type"] =
            "application/json";
    }
    return headers;
}
// Verify role using the server, never localStorage or user metadata.


// ============================================
// VERIFY ROLE AND SECTION ON SERVER
// ============================================

async function loadPathPermissions() {
    const generation = pathAuthGeneration;
    const headers = await getAdminAuthHeaders(false);
    const response = await fetch("/api/me", { headers, cache: "no-store" });
    if (!response.ok) throw new Error(`Permission verification failed (${response.status}).`);
    const profile = await response.json();
    const role = String(profile.role || "").trim().toLowerCase();
    const editor = role === "section_editor" || role === "office_head";
    if (role !== "admin" && !editor) throw new Error("Management access denied.");
    if (editor && !/^[1-9]\d*$/.test(String(profile.team_id ?? ""))) {
        throw new Error("No valid section assigned to this account.");
    }
    if (generation !== pathAuthGeneration) throw new Error("Session changed during verification.");
    pathVerifiedProfile = Object.freeze({ ...profile, role, team_id: profile.team_id ?? null });
    return pathVerifiedProfile;
}


// ============================================
// CENTRALIZED PERMISSION HELPERS
// ============================================

function getPathPermissions() {
    return pathVerifiedProfile;
}
function pathHasAdminAccess() {
    return pathVerifiedProfile?.role === "admin";
}
function pathHasSectionEditorAccess() {
    return ["section_editor", "office_head"].includes(pathVerifiedProfile?.role);
}
function pathCanManageSection(teamId) {
    return (
        pathHasAdminAccess() ||
        (
            pathHasSectionEditorAccess() &&
            teamId != null &&
            String(teamId) === String(pathVerifiedProfile.team_id)
        )
    );
}
function pathCanManageUsers() {
    return pathHasAdminAccess();
}
function pathCanManageSections() {
    return pathHasAdminAccess();
}
let pathAuthCheckPromise = null;


// ============================================
// CHECK SESSION AND ROLE
// ============================================

async function checkAdminSession() {
    if (!pathAuthCheckPromise) {
        pathAuthCheckPromise = (async () => {
            try {
                await loadPathPermissions();
                document.body.classList.add("auth-ready");
                return true;
            } catch (error) {
                console.error("Auth check error:", error);
                await redirectAdminToLogin();
                return false;
            }
        })().finally(() => {
            pathAuthCheckPromise = null;
        });
    }
    return pathAuthCheckPromise;
}


// ============================================
// LOGOUT
// ============================================

async function logoutAdmin() {
    try {
        if (logoutBtn) {
            logoutBtn.disabled = true;
            logoutBtn.textContent = "Logging out...";
        }
        const { error } = await pathSupabase.auth.signOut();
        if (error) throw error;
        pathClearPermissions();
        window.location.replace("/login.html");
    } catch (error) {
        console.error("Logout error:", error);
        alert("Unable to logout. Please try again.");
        if (logoutBtn) {
            logoutBtn.disabled = false;
            logoutBtn.textContent = "Logout";
        }
    }
}


// ============================================
// AUTH STATE CHANGES
// ============================================

pathSupabase.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT" || !session) {
        pathClearPermissions();
        window.location.replace("/login.html");
    }
});
logoutBtn?.addEventListener("click", logoutAdmin);


// ============================================
// START AUTH CHECK
// ============================================

const pathAuthReady = checkAdminSession();
