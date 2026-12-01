// ============================================
// PATH - ADMIN AND SECTION EDITOR LOGIN
// ============================================

// IMPORTANT:
// Use only the publishable key here.
// NEVER use SUPABASE_SECRET_KEY in frontend JS.

const SUPABASE_URL =
    "https://ccvmgrwtxzhvgscjhqqj.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
    "sb_publishable_sugs8pHalzzKSKu33TfgmA_5Tx_OM0-";

const supabaseClient =
    window.supabase.createClient(
        SUPABASE_URL,
        SUPABASE_PUBLISHABLE_KEY
    );


// ============================================
// ELEMENTS
// ============================================

const loginForm =
    document.getElementById("loginForm");

const emailInput =
    document.getElementById("email");

const passwordInput =
    document.getElementById("password");

const loginButton =
    document.getElementById("loginButton");

const loginMessage =
    document.getElementById("loginMessage");

let loginBusy = true;


// ============================================
// VERIFY ACCOUNT ROLE AND ASSIGNED SECTION
// ============================================

async function verifyLoginRole(session) {

    if (!session?.access_token) {
        throw new Error("Unable to verify login session.");
    }

    const response = await fetch("/api/me", {
        headers: {
            Authorization: `Bearer ${session.access_token}`
        },
        cache: "no-store"
    });

    const profile = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(profile.error || "Unable to verify account permissions.");
    }

    const role = String(profile.role || "")
        .trim()
        .toLowerCase();

    if (role === "admin") {
        return;
    }

    if (role === "section_editor" || role === "office_head") {

        if (!/^[1-9]\d*$/.test(String(profile.team_id ?? ""))) {
            throw new Error("Your account has no valid assigned section.");
        }

        return;
    }

    throw new Error("This account does not have management access.");
}


// ============================================
// CLEAR REJECTED SESSION
// ============================================

async function clearRejectedSession() {
    try {
        const { error } = await supabaseClient.auth.signOut({ scope: "local" });
        if (error) throw error;
    } catch (error) {
        console.error("Session cleanup error:", error);
    }
}


// ============================================
// CHECK EXISTING SESSION
// ============================================

async function checkExistingSession() {

    loginButton.disabled = true;

    try {
        const {
            data: { session },
            error
        } = await supabaseClient.auth.getSession();

        if (error) throw error;

        if (session) {
            await verifyLoginRole(session);
            window.location.replace("/admin.html");
        }

    } catch (error) {
        console.error("Session check error:", error);
        await clearRejectedSession();
        loginMessage.textContent = error.message;

    } finally {
        loginBusy = false;
        loginButton.disabled = false;
    }
}


// ============================================
// LOGIN
// ============================================

loginForm?.addEventListener(
    "submit",
    async event => {

        event.preventDefault();

        if (loginBusy) return;
        loginBusy = true;

        loginMessage.textContent = "";
        loginButton.disabled = true;
        loginButton.textContent = "Signing in...";

        const email = emailInput.value.trim();
        const password = passwordInput.value;

        let signedIn = false;

        try {

            const {
                data,
                error
            } = await supabaseClient.auth.signInWithPassword({
                email,
                password
            });

            if (error) throw error;

            if (!data.session) {
                throw new Error("Unable to create login session.");
            }

            signedIn = true;

            await verifyLoginRole(data.session);

            window.location.replace("/admin.html");

        } catch (error) {

            if (signedIn) {
                await clearRejectedSession();
            }

            console.error("Login error:", error);
            loginMessage.textContent = error.message;

        } finally {

            loginBusy = false;
            loginButton.disabled = false;
            loginButton.textContent = "Sign In";
        }
    }
);

checkExistingSession();
