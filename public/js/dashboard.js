// ============================================
// PATH - DASHBOARD
// ============================================
// ============================================
// DASHBOARD ELEMENTS
// ============================================
const permanentPersonnelElement =
    document.getElementById("permanentPersonnel");
const contractualPersonnelElement =
    document.getElementById("contractualPersonnel");
const jobOrderPersonnelElement =
    document.getElementById("jobOrderPersonnel");
const totalTeamsElement =
    document.getElementById("totalTeams");
const totalAssignmentsElement =
    document.getElementById("totalAssignments");
const dashboardTableBody =
    document.getElementById("dashboardTableBody");
const dashboardEmploymentStatusFilter =
    document.getElementById(
        "dashboardEmploymentStatusFilter"
    );
// ============================================
// VIEW ELEMENTS
// ============================================
const manageSectionsBtn =
    document.getElementById("manageSectionsBtn");
const recentAssignmentsView =
    document.getElementById("recentAssignmentsView");
const manageSectionsView =
    document.getElementById("manageSectionsView");
const sectionsTableBody =
    document.getElementById("sectionsTableBody");
// ============================================
// SECTION FORM ELEMENTS
// ============================================
const addSectionBtn =
    document.getElementById("addSectionBtn");
const sectionModal =
    document.getElementById("sectionModal");
const sectionModalTitle =
    document.getElementById("sectionModalTitle");
const sectionModalDescription =
    document.getElementById("sectionModalDescription");
const closeSectionModal =
    document.getElementById("closeSectionModal");
const cancelSection =
    document.getElementById("cancelSection");
const sectionForm =
    document.getElementById("sectionForm");
const sectionCodeInput =
    document.getElementById("sectionCode");
const sectionNameInput =
    document.getElementById("sectionName");
const saveSectionButton =
    document.getElementById("saveSection");
// ============================================
// CALENDAR ELEMENTS
// ============================================
const calendarGrid =
    document.getElementById(
        "calendarGrid"
    );
const calendarMonthLabel =
    document.getElementById(
        "calendarMonthLabel"
    );
const previousMonthBtn =
    document.getElementById(
        "previousMonthBtn"
    );
const nextMonthBtn =
    document.getElementById(
        "nextMonthBtn"
    );
const addActivityBtn =
    document.getElementById(
        "addActivityBtn"
    );
const activityModal =
    document.getElementById(
        "activityModal"
    );
const activityModalTitle =
    document.getElementById(
        "activityModalTitle"
    );
const activityModalDescription =
    document.getElementById(
        "activityModalDescription"
    );
const closeActivityModal =
    document.getElementById(
        "closeActivityModal"
    );
const cancelActivity =
    document.getElementById(
        "cancelActivity"
    );
const activityForm =
    document.getElementById(
        "activityForm"
    );
const activityTitleInput =
    document.getElementById(
        "activityTitle"
    );
const activityDateInput =
    document.getElementById(
        "activityDate"
    );
// Multi-select activity controls
const activityControl = id => document.getElementById(id);
let activityTeamChoices = [];
let activityPeopleChoices = [];
let selectedTeamIds = [];
let selectedPersonnelIds = [];
let activityPersonnelRequest = 0;
let activityOptionsReady = false;
let activitySectionsReady = false;
let activityPersonnelTimer = null;
let activityPersonnelError = "";
let activitySaving = false;
const activityPersonnelCache = new Map();
let activityModalGeneration = 0;
let pathCurrentActivity = null;
let pathHistoryRequest = 0;

// ============================================
// ACTIVITY STATUS AND HISTORY CONTROLS
// ============================================
const pathActivityStatuses = ["Scheduled", "Rescheduled", "Completed", "Cancelled", "Postponed"];
const pathVenue = activityControl("activityVenue");
const pathStatus = activityControl("activityStatus");
const pathRemarks = activityControl("activityRemarks");
const pathHistoryModal = activityControl("activityHistoryModal");
const pathHistoryList = activityControl("activityHistoryList");

function pathScheduleLabel(start, end) {
    return start ? (end && end !== start ? `${start} – ${end}` : start) : "Not recorded";
}

function pathSetupActivityDetails(activity, editable) {
    pathCurrentActivity = activity;
    pathVenue.value = activity?.venue || "";
    pathVenue.disabled = !editable;
    pathStatus.value = activity?.status || "Scheduled";
    pathStatus.disabled = !editable;
    pathRemarks.value = "";
    pathRemarks.required = false;
    pathRemarks.disabled = !editable;
    pathRemarks.closest(".form-group").hidden = !editable;
    activityControl("activityStatusGroup").hidden = !activity;
    activityControl("activityOriginalScheduleGroup").hidden = !activity;
    activityControl("activityOriginalSchedule").textContent = pathScheduleLabel(
        activity?.original_start_date || activity?.activity_date,
        activity?.original_end_date || activity?.end_date
    );
    activityControl("activityExtraActions").hidden = !activity;
    activityControl("rescheduleActivityBtn").hidden = !activity || !editable;
    activityControl("activityHistoryBtn").hidden = !activity;
    activityControl("activityRemarksHint").textContent = "Enter new remarks for this change. Previous remarks are available in Activity History.";
}

function pathDatesChanged() {
    return !!pathCurrentActivity && (activityDateInput.value !== pathCurrentActivity.activity_date ||
        activityEndDateInput.value !== (pathCurrentActivity.end_date || pathCurrentActivity.activity_date));
}

function pathSyncActivityStatus() {
    if (!pathCurrentActivity || activityFormMode !== "edit") return;
    if (pathDatesChanged()) pathStatus.value = "Rescheduled";
    else if (pathStatus.value === "Rescheduled" && pathCurrentActivity.status !== "Rescheduled") {
        pathStatus.value = pathCurrentActivity.status || "Scheduled";
    }
    pathRemarks.required = pathDatesChanged() ||
        (pathStatus.value !== pathCurrentActivity.status && ["Cancelled", "Postponed"].includes(pathStatus.value));
}

function pathCloseHistory() {
    ++pathHistoryRequest;
    pathHistoryModal.classList.remove("show");
    if (activityModal.classList.contains("show")) {
        activityModal.style.visibility = "";
        activityControl("activityHistoryBtn").focus();
    }
}

async function pathOpenHistory() {
    if (!selectedActivityId || !pathDashboardPermissionsReady || !pathDashboardPermissions || activitySaving) return;
    const id = selectedActivityId;
    const request = ++pathHistoryRequest;
    pathHistoryList.textContent = "Loading activity history...";
    activityModal.style.visibility = "hidden";
    pathHistoryModal.classList.add("show");
    activityControl("closeActivityHistoryModal").focus();
    try {
        const headers = await getAdminAuthHeaders(false);
        const response = await fetch(`/api/activity-history?activityId=${encodeURIComponent(id)}`, { headers, cache: "no-store" });
        const history = await response.json();
        if (request !== pathHistoryRequest) return;
        if (!response.ok || !Array.isArray(history)) throw new Error(history.error || "Unable to load history.");
        pathHistoryList.replaceChildren();
        if (!history.length) pathHistoryList.textContent = "No recorded history yet.";
        for (const item of history) {
            const entry = document.createElement("article");
            entry.className = "path-activity-history-entry";

            function addText(parent, tag, className, value) {
                const element = document.createElement(tag);
                element.className = className;
                element.textContent = value;
                parent.appendChild(element);
                return element;
            }

            const header = document.createElement("div");
            header.className = "path-history-header";
            entry.appendChild(header);
            addText(header, "strong", "path-history-action", item.action || "Updated");
            const timestamp = new Date(item.created_at);
            addText(header, "span", "path-history-time",
                item.created_at && !Number.isNaN(timestamp.getTime())
                    ? timestamp.toLocaleString("en-PH", {
                        dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila"
                    }) : "Date not recorded");
            addText(entry, "p", "path-history-person", `By: ${item.changed_by_name || "Unknown user"}`);

            const details = document.createElement("div");
            details.className = "path-history-details";
            entry.appendChild(details);
            const created = item.action === "Created";
            const fields = [
                ["Schedule", pathScheduleLabel(item.old_start_date, item.old_end_date), pathScheduleLabel(item.new_start_date, item.new_end_date)],
                ["Status", item.old_status || "—", item.new_status || "—"],
                ["Venue", item.old_venue || "—", item.new_venue || "—"]
            ];
            for (const [label, previous, current] of fields) {
                const field = document.createElement("div");
                field.className = "path-history-field";
                details.appendChild(field);
                addText(field, "span", "path-history-label", label);
                if (!created && previous !== current) {
                    addText(field, "span", "path-history-previous", `Previous: ${previous}`);
                    addText(field, "span", "path-history-current", `New: ${current}`);
                } else {
                    addText(field, "span", "path-history-current", current);
                }
            }
            const remarks = document.createElement("div");
            remarks.className = "path-history-remarks";
            entry.appendChild(remarks);
            addText(remarks, "span", "path-history-label", "Remarks");
            addText(remarks, "p", "path-history-remarks-text", item.remarks || "No remarks recorded.");
            pathHistoryList.appendChild(entry);
        }
    } catch (error) {
        if (request === pathHistoryRequest) pathHistoryList.textContent = error.message;
    }
}

activityControl("activityHistoryBtn").addEventListener("click", pathOpenHistory);
activityControl("closeActivityHistoryModal").addEventListener("click", pathCloseHistory);
activityControl("cancelActivityHistory").addEventListener("click", pathCloseHistory);
pathHistoryModal.addEventListener("click", event => {
    if (event.target === pathHistoryModal) pathCloseHistory();
});
activityControl("rescheduleActivityBtn").addEventListener("click", () => {
    if (!pathCanManageActivity(pathCurrentActivity) || activitySaving) return;
    activityModalTitle.textContent = "Reschedule Activity";
    activityModalDescription.textContent = "Choose new dates and enter the reason for rescheduling.";
    activityDateInput.focus();
});
for (const id of ["activityDate", "activityEndDate", "activityStatus"]) {
    activityControl(id).addEventListener("change", pathSyncActivityStatus);
}


const activityEndDateInput =
    document.getElementById(
        "activityEndDate"
    );
const activityDescriptionInput =
    document.getElementById(
        "activityDescription"
    );
const deleteActivityBtn =
    document.getElementById(
        "deleteActivityBtn"
    );
const saveActivityBtn =
    document.getElementById(
        "saveActivityBtn"
    );
// ============================================
// STATE
// ============================================
let currentDashboardView =
    "assignments";
let sectionFormMode =
    "add";
let selectedSectionId =
    null;
let calendarCurrentDate =
    new Date();
let calendarActivities = [];
let selectedActivityId =
    null;
let activityFormMode =
    "add";
let activityTeamsLoaded =
    false;
let activityTeamsLoadingPromise =
    null;
let dashboardAssignments = [];
// ============================================
// Section Editor access: calendar edits are restricted to the assigned section.
let pathDashboardPermissions = null;
let pathDashboardPermissionsReady = false;

async function loadPathDashboardPermissions() {
    try {
        if (!(await pathAuthReady)) throw new Error('Unable to verify section permissions.');
        const profile = getPathPermissions();
        if (!profile || !['admin', 'section_editor', 'office_head'].includes(profile.role)) throw new Error('Access denied.');
        if (['section_editor', 'office_head'].includes(profile.role) && !/^[1-9]\d*$/.test(String(profile.team_id ?? ''))) throw new Error('Section not assigned.');
        pathDashboardPermissions = profile;
    } catch (error) {
        console.error('Dashboard permissions:', error);
        pathDashboardPermissions = null; // Fail closed
    } finally {
        pathDashboardPermissionsReady = true;
        applyPathDashboardPermissions();
        // Refresh existing entries if activities loaded before permissions.
        if (calendarActivities.length) {
            renderCalendar();
        }
    }
}

function pathIsAdmin() { return pathDashboardPermissionsReady && pathHasAdminAccess(); }
function pathCanManageActivity(activity) {
    if (!activity || !pathDashboardPermissionsReady) return false;
    if (pathIsAdmin()) return true;
    const teamId = activity.team_id;
    return pathHasSectionEditorAccess() &&
        teamId != null &&
        pathCanManageSection(teamId) &&
        (!Array.isArray(activity.team_ids) || (activity.team_ids.length === 1 && String(activity.team_ids[0]) === String(teamId))) &&
        (!Array.isArray(activity.sections) || (activity.sections.length === 1 && String(activity.sections[0]?.id) === String(teamId)));
}
// Visual highlighting only; does not grant editing permissions.
function pathIsOwnSectionActivity(activity) {
    const profile = pathDashboardPermissions;
    if (!pathDashboardPermissionsReady || !profile ||
        !["section_editor", "office_head"].includes(profile.role) ||
        profile.team_id == null || !activity) {
        return false;
    }
    const sectionId = String(profile.team_id);
    return String(activity.team_id ?? "") === sectionId ||
        (Array.isArray(activity.team_ids) &&
            activity.team_ids.some(id => String(id) === sectionId)) ||
        (Array.isArray(activity.sections) &&
            activity.sections.some(section => String(section?.id ?? "") === sectionId));
}

function pathCanCreateActivity() {
    return pathDashboardPermissionsReady && (pathIsAdmin() || (pathHasSectionEditorAccess() && getPathPermissions()?.team_id != null));
}
function applyPathDashboardPermissions() {
    const admin = pathIsAdmin();
    if (manageSectionsBtn) manageSectionsBtn.hidden = !admin;
    if (addSectionBtn) addSectionBtn.hidden = !admin;
    // Keep the original calendar layout and markup intact.
    if (addActivityBtn) addActivityBtn.hidden = !pathCanCreateActivity();
    document.querySelectorAll('a[href*="manage-users"], a[href*="users.html"]').forEach(link => {
        link.hidden = !admin;
    });
}
function pathSetActivityOffice() {
    if (activityFormMode !== "view" && !pathIsAdmin() && pathCanCreateActivity()) {
        selectedTeamIds = [String(pathDashboardPermissions.team_id)];
    }
    renderActivitySelections();
}

// ============================================
async function loadDashboard() {
    try {
        const response =
            await fetch(
                "/api/dashboard",
                {
                    cache: "no-store"
                }
            );
        const data =
            await response.json();
        if (!response.ok) {
            throw new Error(
                data.error ||
                "Unable to load dashboard."
            );
        }
        if (permanentPersonnelElement) {
            permanentPersonnelElement.textContent =
                data.permanentPersonnel ?? 0;
        }
        if (contractualPersonnelElement) {
            contractualPersonnelElement.textContent =
                data.contractualPersonnel ?? 0;
        }
        if (jobOrderPersonnelElement) {
            jobOrderPersonnelElement.textContent =
                data.jobOrderPersonnel ?? 0;
        }
        if (totalTeamsElement) {
            totalTeamsElement.textContent =
                data.totalTeams ?? 0;
        }
        if (totalAssignmentsElement) {
            totalAssignmentsElement.textContent =
                data.totalAssignments ?? 0;
        }
        dashboardAssignments =
            Array.isArray(data.assignments)
                ? data.assignments
                : [];
        applyDashboardEmploymentStatusFilter();
    } catch (error) {
        console.error(
            "Dashboard error:",
            error
        );
    }
}
// ============================================
// FILTER BY EMPLOYMENT STATUS
// ============================================
function applyDashboardEmploymentStatusFilter() {
    const selectedStatus =
        String(
            dashboardEmploymentStatusFilter?.value || ""
        )
            .trim()
            .toLowerCase();
    const filtered =
        dashboardAssignments.filter(
            record => {
                const employmentStatus =
                    String(
                        record.personnel
                            ?.employment_status ||
                        ""
                    )
                        .trim()
                        .toLowerCase();
                return (
                    !selectedStatus ||
                    employmentStatus ===
                        selectedStatus
                );
            }
        );
    renderDashboardAssignments(
        filtered
    );
}
dashboardEmploymentStatusFilter
    ?.addEventListener(
        "change",
        applyDashboardEmploymentStatusFilter
    );
// ============================================
// RENDER ASSIGNMENTS
// ============================================
function normalizeDashboardPersonName(name) {
    return String(name || "")
        .trim()
        .toLowerCase()
        .replace(/[.,]/g, "")
        .replace(/\s+/g, " ");
}
function groupDashboardAssignmentsByPerson(records) {
    const groups = new Map();
    records.forEach(record => {
        const personnel =
            record.personnel || {};
        const fullName =
            personnel.full_name || "";
        const key =
            normalizeDashboardPersonName(
                fullName
            ) ||
            `assignment-${record.id}`;
        if (!groups.has(key)) {
            groups.set(
                key,
                {
                    fullName,
                    records: []
                }
            );
        }
        groups
            .get(key)
            .records
            .push(record);
    });
    return Array.from(
        groups.values()
    );
}
function renderDashboardAssignments(records) {
    if (!dashboardTableBody) {
        return;
    }
    if (!records.length) {
        dashboardTableBody.innerHTML = `
            <tr>
                <td
                    colspan="4"
                    class="empty-state"
                >
                    No assignments found.
                </td>
            </tr>
        `;
        return;
    }
    const groupedRecords =
        groupDashboardAssignmentsByPerson(
            records
        );
    dashboardTableBody.innerHTML =
        groupedRecords
            .map(group => {
                const rowCount =
                    group.records.length;
                return group.records
                    .map(
                        (record, index) => {
                            const personnel =
                                record.personnel || {};
                            const team =
                                record.teams || {};
                            const designation =
                                record.designation ||
                                personnel.designation ||
                                "";
                            const responsiblePersonCell =
                                index === 0
                                    ? `
                                        <td
                                            rowspan="${rowCount}"
                                            class="dashboard-grouped-person-cell"
                                        >
                                            ${escapeDashboardHTML(
                                                group.fullName
                                            )}
                                        </td>
                                    `
                                    : "";
                            return `
                                <tr>
                                    ${responsiblePersonCell}
                                    <td>
                                        ${escapeDashboardHTML(
                                            designation
                                        )}
                                    </td>
                                    <td>
                                        ${escapeDashboardHTML(
                                            record.functions_activities || ""
                                        )}
                                    </td>
                                    <td>
                                        ${escapeDashboardHTML(
                                            team.code || ""
                                        )}
                                    </td>
                                </tr>
                            `;
                        }
                    )
                    .join("");
            })
            .join("");
}
// ============================================
// SWITCH DASHBOARD VIEW
// ============================================
manageSectionsBtn?.addEventListener(
    "click",
    async () => {
        if (!pathIsAdmin()) return;
        if (
            currentDashboardView ===
            "assignments"
        ) {
            currentDashboardView =
                "sections";
            recentAssignmentsView
                ?.classList
                .add("hidden");
            manageSectionsView
                ?.classList
                .remove("hidden");
            manageSectionsBtn.textContent =
                "Recent Assignments";
            await loadSections();
        } else {
            currentDashboardView =
                "assignments";
            manageSectionsView
                ?.classList
                .add("hidden");
            recentAssignmentsView
                ?.classList
                .remove("hidden");
            manageSectionsBtn.textContent =
                "Manage Sections";
        }
    }
);
// ============================================
// LOAD SECTIONS
// ============================================
async function loadSections() {
    if (!sectionsTableBody) {
        return;
    }
    sectionsTableBody.innerHTML = `
        <tr>
            <td
                colspan="3"
                class="empty-state"
            >
                Loading sections...
            </td>
        </tr>
    `;
    try {
        const response =
            await fetch(
                "/api/teams",
                {
                    cache: "no-store"
                }
            );
        const teams =
            await response.json();
        if (!response.ok) {
            throw new Error(
                teams.error ||
                "Unable to load sections."
            );
        }
        if (
            !Array.isArray(teams) ||
            !teams.length
        ) {
            sectionsTableBody.innerHTML = `
                <tr>
                    <td
                        colspan="3"
                        class="empty-state"
                    >
                        No sections found.
                    </td>
                </tr>
            `;
            return;
        }
        sectionsTableBody.innerHTML =
            teams
                .map(team => {
                    return `
                        <tr>
                            <td>
                                <strong>
                                    ${escapeDashboardHTML(
                                        team.code
                                    )}
                                </strong>
                            </td>
                            <td>
                                ${escapeDashboardHTML(
                                    team.name
                                )}
                            </td>
                            <td>
                                <div class="section-actions">
                                    <button
                                        type="button"
                                        class="edit-section-button"
                                        data-id="${team.id}"
                                        data-code="${escapeDashboardHTML(
                                            team.code
                                        )}"
                                        data-name="${escapeDashboardHTML(
                                            team.name
                                        )}"
                                    >
                                        Edit
                                    </button>
                                    <button
                                        type="button"
                                        class="delete-section-button"
                                        data-id="${team.id}"
                                        data-code="${escapeDashboardHTML(
                                            team.code
                                        )}"
                                    >
                                        Delete
                                    </button>
                                </div>
                            </td>
                        </tr>
                    `;
                })
                .join("");
    } catch (error) {
        sectionsTableBody.innerHTML = `
            <tr>
                <td
                    colspan="3"
                    class="empty-state"
                >
                    ${escapeDashboardHTML(
                        error.message
                    )}
                </td>
            </tr>
        `;
    }
}
// ============================================
// OPEN ADD SECTION
// ============================================
addSectionBtn?.addEventListener(
    "click",
    () => {
        if (!pathIsAdmin()) return;
        sectionFormMode =
            "add";
        selectedSectionId =
            null;
        sectionModalTitle.textContent =
            "Add Section";
        sectionModalDescription.textContent =
            "Add a new PMED section or division.";
        saveSectionButton.textContent =
            "Save Section";
        sectionForm.reset();
        sectionModal.classList.add(
            "show"
        );
        document.body.style.overflow =
            "hidden";
        sectionCodeInput.focus();
    }
);
// ============================================
// OPEN EDIT SECTION
// ============================================
sectionsTableBody?.addEventListener(
    "click",
    event => {
        const editButton =
            event.target.closest(
                ".edit-section-button"
            );
        if (!editButton || !pathIsAdmin()) {
            return;
        }
        sectionFormMode =
            "edit";
        selectedSectionId =
            editButton.dataset.id;
        sectionModalTitle.textContent =
            "Edit Section";
        sectionModalDescription.textContent =
            "Update the PMED section information.";
        sectionCodeInput.value =
            editButton.dataset.code || "";
        sectionNameInput.value =
            editButton.dataset.name || "";
        saveSectionButton.textContent =
            "Save Changes";
        sectionModal.classList.add(
            "show"
        );
        document.body.style.overflow =
            "hidden";
        sectionCodeInput.focus();
    }
);
// ============================================
// CLOSE MODAL
// ============================================
function closeSectionModalWindow() {
    sectionModal?.classList.remove(
        "show"
    );
    document.body.style.overflow =
        "";
    sectionForm?.reset();
    sectionFormMode =
        "add";
    selectedSectionId =
        null;
    if (saveSectionButton) {
        saveSectionButton.disabled =
            false;
        saveSectionButton.textContent =
            "Save Section";
    }
}
closeSectionModal?.addEventListener(
    "click",
    closeSectionModalWindow
);
cancelSection?.addEventListener(
    "click",
    closeSectionModalWindow
);
sectionModal?.addEventListener(
    "click",
    event => {
        if (
            event.target ===
            sectionModal
        ) {
            closeSectionModalWindow();
        }
    }
);
// ============================================
// ADD / UPDATE SECTION
// ============================================
sectionForm?.addEventListener(
    "submit",
    async event => {
        event.preventDefault();
        if (!pathIsAdmin()) return;
        const code =
            sectionCodeInput
                .value
                .trim()
                .toUpperCase();
        const name =
            sectionNameInput
                .value
                .trim();
        if (!code || !name) {
            alert(
                "Please complete all required fields."
            );
            return;
        }
        try {
            saveSectionButton.disabled =
                true;
            saveSectionButton.textContent =
                sectionFormMode === "edit"
                    ? "Saving..."
                    : "Saving...";
            let endpoint =
                "/api/teams";
            let method =
                "POST";
            if (
                sectionFormMode === "edit"
            ) {
                endpoint =
                    `/api/teams/${selectedSectionId}`;
                method =
                    "PUT";
            }
            const headers =
                await getAdminAuthHeaders();
            const response =
                await fetch(
                    endpoint,
                    {
                        method,
                        headers,
                        body: JSON.stringify({
                            code,
                            name
                        })
                    }
                );
            const result =
                await response.json();
            if (!response.ok) {
                throw new Error(
                    result.error ||
                    "Unable to save section."
                );
            }
            closeSectionModalWindow();
            await refreshSidebarAfterSectionChange();
            await loadDashboard();
            if (
                currentDashboardView ===
                "sections"
            ) {
                await loadSections();
            }
        } catch (error) {
            console.error(
                "Save section error:",
                error
            );
            alert(
                error.message
            );
        } finally {
            saveSectionButton.disabled =
                false;
        }
    }
);
// ============================================
// DELETE SECTION
// ============================================
sectionsTableBody?.addEventListener(
    "click",
    async event => {
        const deleteButton =
            event.target.closest(
                ".delete-section-button"
            );
        if (!deleteButton || !pathIsAdmin()) {
            return;
        }
        const id =
            deleteButton.dataset.id;
        const code =
            deleteButton.dataset.code;
        const confirmed =
            confirm(
                `Are you sure you want to delete ${code}?`
            );
        if (!confirmed) {
            return;
        }
        try {
            deleteButton.disabled =
                true;
            deleteButton.textContent =
                "Deleting...";
            const headers =
                await getAdminAuthHeaders(false);
            const response =
                await fetch(
                    `/api/teams/${id}`,
                    {
                        method: "DELETE",
                        headers
                    }
                );
            const result =
                await response.json();
            if (!response.ok) {
                throw new Error(
                    result.error ||
                    "Unable to delete section."
                );
            }
            await refreshSidebarAfterSectionChange();
            await loadDashboard();
            await loadSections();
        } catch (error) {
            console.error(
                "Delete section error:",
                error
            );
            alert(
                error.message
            );
            deleteButton.disabled =
                false;
            deleteButton.textContent =
                "Delete";
        }
    }
);
// ============================================
// REFRESH SIDEBAR
// ============================================
async function refreshSidebarAfterSectionChange() {
    try {
        const response =
            await fetch(
                "/api/teams",
                {
                    cache: "no-store"
                }
            );
        const teams =
            await response.json();
        if (
            response.ok &&
            Array.isArray(teams)
        ) {
            localStorage.setItem(
                "path_sidebar_teams",
                JSON.stringify(teams)
            );
        }
        if (
            typeof refreshAdminTeams ===
            "function"
        ) {
            await refreshAdminTeams();
        } else if (
            typeof loadAdminSidebar ===
            "function"
        ) {
            await loadAdminSidebar();
        }
    } catch (error) {
        console.error(
            "Sidebar refresh error:",
            error
        );
    }
}
// ============================================
// CALENDAR HELPERS
// ============================================
// ============================================
// SECTION COLOR PALETTE
// ============================================
const pathSectionColors = Object.freeze({
    PMED: ["#14532D", "#DCFCE7"],
    PPS: ["#1D4ED8", "#DBEAFE"],
    MES: ["#6D28D9", "#EDE9FE"],
    IMS: ["#0E7490", "#CFFAFE"],
    AMIA: ["#A16207", "#FEF9C3"],
    RSBSA: ["#C2410C", "#FFEDD5"],
    F2C2: ["#BE185D", "#FCE7F3"],
    RAFC: ["#0F766E", "#CCFBF1"],
    "I-PLAN": ["#3730A3", "#E0E7FF"],
    GENERAL: ["#475569", "#F1F5F9"]
});

function pathSectionColor(code) {
    const key = String(code || "GENERAL").trim().toUpperCase();
    return Object.hasOwn(pathSectionColors, key)
        ? pathSectionColors[key]
        : pathSectionColors.GENERAL;
}

function pathSectionDot(code) {
    return `<span aria-hidden="true" class="path-section-dot" style="background:${pathSectionColor(code)[0]}"></span>`;
}

// ============================================
// CALENDAR SECTION FILTERS
// ============================================
const pathCalendarSectionFilters = new Set();

function pathActivitySectionCodes(activity) {
    const codes = (activity.sections || [])
        .map(team => team.code)
        .filter(Boolean);
    if (!codes.length && activity.teams?.code) {
        codes.push(activity.teams.code);
    }
    return codes.length
        ? codes.map(code => String(code).trim().toUpperCase())
        : ["GENERAL"];
}

function pathMatchesCalendarSection(activity) {
    return pathCalendarSectionFilters.size === 0 ||
        pathActivitySectionCodes(activity).some(
            code => pathCalendarSectionFilters.has(code)
        );
}

function pathRenderCalendarLegend() {
    let legend = document.getElementById("pathCalendarLegend");
    if (!legend) {
        legend = document.createElement("div");
        legend.id = "pathCalendarLegend";
        legend.setAttribute("role", "group");
        legend.setAttribute("aria-label", "Filter calendar by section");
        const weekdays = calendarGrid.parentElement.querySelector(".calendar-weekdays");
        (weekdays || calendarGrid).before(legend);
        legend.addEventListener("click", event => {
            const button = event.target.closest("button[data-section-filter]");
            if (!button) return;
            const code = button.dataset.sectionFilter;
            if (code === "ALL") {
                pathCalendarSectionFilters.clear();
            } else if (pathCalendarSectionFilters.has(code)) {
                pathCalendarSectionFilters.delete(code);
            } else {
                pathCalendarSectionFilters.add(code);
            }
            // Keep the loading overlay or error message intact.
            if (calendarGrid.classList.contains("calendar-grid-loading") ||
                calendarGrid.querySelector(".calendar-error")) {
                pathRenderCalendarLegend();
            } else {
                renderCalendar();
            }
            Array.from(legend.querySelectorAll("button")).find(
                item => item.dataset.sectionFilter === code
            )?.focus({ preventScroll: true });
        });
    }
    const codes = new Set([
        ...Object.keys(pathSectionColors),
        ...calendarActivities.flatMap(pathActivitySectionCodes),
        ...pathCalendarSectionFilters
    ]);
    // General activities remain visible under All Sections.
    codes.delete("GENERAL");
    pathCalendarSectionFilters.delete("GENERAL");
    legend.innerHTML = ["ALL", ...codes].map(code => {
        const active = code === "ALL"
            ? pathCalendarSectionFilters.size === 0
            : pathCalendarSectionFilters.has(code);
        const label = code === "ALL" ? "All Sections" : code;
        const [ink, background] = pathSectionColor(code);
        return `<button type="button" class="path-section-filter" data-section-filter="${escapeDashboardHTML(code)}" aria-pressed="${active}" style="--filter-ink:${ink};--filter-bg:${background}">${code === "ALL" ? "" : pathSectionDot(code)}${escapeDashboardHTML(label)}</button>`;
    }).join("");
}

function padCalendarNumber(value) {
    return String(value)
        .padStart(2, "0");
}
function formatCalendarDate(date) {
    return [
        date.getFullYear(),
        padCalendarNumber(
            date.getMonth() + 1
        ),
        padCalendarNumber(
            date.getDate()
        )
    ].join("-");
}
function getCalendarMonthRange() {
    const year =
        calendarCurrentDate
            .getFullYear();
    const month =
        calendarCurrentDate
            .getMonth();
    const firstDay =
        new Date(
            year,
            month,
            1
        );
    const lastDay =
        new Date(
            year,
            month + 1,
            0
        );
    return {
        start:
            formatCalendarDate(
                firstDay
            ),
        end:
            formatCalendarDate(
                lastDay
            )
    };
}
function formatActivityTime(value) {
    if (!value) {
        return "";
    }
    const parts =
        String(value)
            .split(":");
    if (parts.length < 2) {
        return value;
    }
    const hour =
        Number(parts[0]);
    const minute =
        parts[1];
    const suffix =
        hour >= 12
            ? "PM"
            : "AM";
    const displayHour =
        hour % 12 || 12;
    return (
        `${displayHour}:${minute} ${suffix}`
    );
}
// ============================================
// CALENDAR LOADING STATE
// Keeps the calendar visible while activities load.
// ============================================
function ensureCalendarLoadingStyles() {
    if (
        document.getElementById(
            "pathCalendarLoadingStyles"
        )
    ) {
        return;
    }
    const style =
        document.createElement(
            "style"
        );
    style.id =
        "pathCalendarLoadingStyles";
    style.textContent = `
        .calendar-grid.calendar-grid-loading {
            position: relative;
            min-height: 300px;
        }
        .calendar-loading-overlay {
            position: absolute;
            inset: 0;
            z-index: 20;
            display: flex;
            align-items: center;
            justify-content: center;
            background:
                rgba(248, 252, 249, 0.76);
            backdrop-filter:
                blur(1px);
            pointer-events: none;
        }
        .calendar-loading-box {
            display: inline-flex;
            align-items: center;
            gap: 10px;
            padding: 10px 16px;
            background: #ffffff;
            border:
                1px solid #cfe3d5;
            border-radius: 999px;
            color: #14532d;
            font-size: 12px;
            font-weight: 700;
            box-shadow:
                0 6px 18px
                rgba(20, 83, 45, 0.10);
        }
        .calendar-loading-spinner {
            width: 16px;
            height: 16px;
            border:
                2px solid #d8eadf;
            border-top-color:
                #1f7a45;
            border-radius: 50%;
            animation:
                pathCalendarSpin
                0.8s
                linear
                infinite;
        }
        @keyframes pathCalendarSpin {
            to {
                transform:
                    rotate(360deg);
            }
        }
    `;
    document.head.appendChild(
        style
    );
}
function showCalendarLoadingState() {
    if (!calendarGrid) {
        return;
    }
    ensureCalendarLoadingStyles();
    // Show the actual month grid immediately.
    // Activities are filled in as soon as the API finishes.
    calendarActivities = [];
    renderCalendar();
    calendarGrid
        .classList
        .add(
            "calendar-grid-loading"
        );
    const overlay =
        document.createElement(
            "div"
        );
    overlay.className =
        "calendar-loading-overlay";
    overlay.innerHTML = `
        <div class="calendar-loading-box">
            <span
                class="calendar-loading-spinner"
                aria-hidden="true"
            ></span>
            <span>
                Loading activities...
            </span>
        </div>
    `;
    calendarGrid.appendChild(
        overlay
    );
}
function hideCalendarLoadingState() {
    if (!calendarGrid) {
        return;
    }
    calendarGrid
        .classList
        .remove(
            "calendar-grid-loading"
        );
    calendarGrid
        .querySelector(
            ".calendar-loading-overlay"
        )
        ?.remove();
}
// ============================================
// LOAD CALENDAR ACTIVITIES
// ============================================
async function loadCalendarActivities() {
    if (!calendarGrid) {
        return;
    }
    const {
        start,
        end
    } =
        getCalendarMonthRange();
    showCalendarLoadingState();
    try {
        const response =
            await fetch(
                `/api/activities?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}`,
                {
                    cache: "no-store"
                }
            );
        const result =
            await response.json();
        if (!response.ok) {
            throw new Error(
                result.error ||
                "Unable to load calendar activities."
            );
        }
        calendarActivities =
            Array.isArray(result)
                ? result
                : [];
        hideCalendarLoadingState();
        renderCalendar();
    } catch (error) {
        hideCalendarLoadingState();
        console.error(
            "Calendar load error:",
            error
        );
        calendarGrid.innerHTML = `
            <div class="calendar-error">
                ${escapeDashboardHTML(
                    error.message
                )}
            </div>
        `;
    }
}
// ============================================
// CALENDAR INTERACTION STYLES
// Whole date cell is clickable.
// ============================================
function ensureCalendarInteractionStyles() {
    if (
        document.getElementById(
            "pathCalendarInteractionStyles"
        )
    ) {
        return;
    }
    const style =
        document.createElement(
            "style"
        );
    style.id =
        "pathCalendarInteractionStyles";
    style.textContent = `
        .calendar-day[data-date] {
            cursor: pointer;
            transition:
                background 0.16s ease,
                box-shadow 0.16s ease,
                transform 0.16s ease;
        }
        .calendar-day[data-date]:hover {
            background: #f3faf5;
            box-shadow:
                inset 0 0 0 1px
                #b9d7c3;
        }
        .calendar-day.calendar-day-has-activity {
            background:
                linear-gradient(
                    180deg,
                    #ffffff 0%,
                    #f7fcf8 100%
                );
        }
        .calendar-day.calendar-day-has-activity:hover {
            background:
                linear-gradient(
                    180deg,
                    #eef8f1 0%,
                    #f7fcf8 100%
                );
            box-shadow:
                inset 0 0 0 2px
                rgba(31, 122, 69, 0.18);
        }
        .calendar-day[data-date]:focus-visible {
            outline:
                2px solid #1f7a45;
            outline-offset:
                -2px;
        }
        .calendar-activity {
            width: 100%;
            border:
                1px solid #d5e7db;
            border-radius: 7px;
            background:
                #edf7f0;
            color:
                #14532d;
            cursor: pointer;
            text-align: left;
            transition:
                background 0.16s ease,
                border-color 0.16s ease,
                box-shadow 0.16s ease;
        }
        .calendar-activity:hover {
            background:
                #dff1e5;
            border-color:
                #b6d6c0;
            box-shadow:
                0 2px 7px
                rgba(20, 83, 45, 0.08);
        }
        .path-section-dot {
            display: inline-block;
            width: 9px;
            height: 9px;
            border-radius: 50%;
            flex: 0 0 9px;
            margin-right: 4px;
        }
        #pathCalendarLegend {
            display: flex;
            flex-wrap: wrap;
            gap: 6px 14px;
            padding: 8px 0;
            font-size: 11px;
        }
        #pathCalendarLegend .path-section-filter {
            display: inline-flex;
            align-items: center;
            padding: 5px 9px;
            border: 1px solid #d5e7db;
            border-radius: 6px;
            background: #ffffff;
            color: #334155;
            font: inherit;
            cursor: pointer;
        }
        #pathCalendarLegend .path-section-filter:hover,
        #pathCalendarLegend .path-section-filter[aria-pressed="true"] {
            background: var(--filter-bg);
            color: var(--filter-ink);
            border-color: var(--filter-ink);
        }
        #pathCalendarLegend .path-section-filter[aria-pressed="true"] {
            font-weight: 700;
            box-shadow: inset 0 0 0 1px var(--filter-ink);
        }
        #pathCalendarLegend .path-section-filter:focus-visible {
            outline: 2px solid #14532d;
            outline-offset: 2px;
        }
        .calendar-activity.path-colored-activity {
            background: var(--path-section-bg) !important;
            color: var(--path-section-ink) !important;
            border-color: var(--path-section-ink) !important;
        }
        .calendar-activity.path-colored-activity .calendar-activity-title,
        .calendar-activity.path-colored-activity .calendar-activity-team {
            color: inherit !important;
        }
        .calendar-activity.path-colored-activity:hover {
            filter: brightness(0.96);
        }
        .calendar-activity.path-colored-activity.calendar-activity-own-section {
            border-width: 2px;
        }
        .calendar-activity-title {
            font-weight: 700;
        }
        .path-activity-status {
            display: block;
            font-size: 10px;
            font-weight: 600;
        }
        #activityForm [hidden] { display: none !important; }
        #activityModal .calendar-modal-card { max-height: 90vh; overflow-y: auto; }
        .calendar-activity-time {
            color: #2f7f49;
            font-weight: 700;
        }
        .calendar-day-has-activity
        .calendar-day-number {
            color: #14532d;
            font-weight: 800;
        }
    `;
    document.head.appendChild(
        style
    );
}
// ============================================
// RENDER CALENDAR
// ============================================
function renderCalendar() {
    if (
        !calendarGrid ||
        !calendarMonthLabel
    ) {
        return;
    }
    ensureCalendarInteractionStyles();
    pathRenderCalendarLegend();
    const year =
        calendarCurrentDate
            .getFullYear();
    const month =
        calendarCurrentDate
            .getMonth();
    calendarMonthLabel.textContent =
        calendarCurrentDate
            .toLocaleDateString(
                undefined,
                {
                    month: "long",
                    year: "numeric"
                }
            );
    const firstDay =
        new Date(
            year,
            month,
            1
        );
    const lastDay =
        new Date(
            year,
            month + 1,
            0
        );
    const leadingDays =
        firstDay.getDay();
    const totalDays =
        lastDay.getDate();
    const today =
        formatCalendarDate(
            new Date()
        );
    const cells = [];
    for (
        let index = 0;
        index < leadingDays;
        index += 1
    ) {
        cells.push(`
            <div
                class="calendar-day calendar-day-empty"
                aria-hidden="true"
            ></div>
        `);
    }
    for (
        let day = 1;
        day <= totalDays;
        day += 1
    ) {
        const date =
            new Date(
                year,
                month,
                day
            );
        const dateString =
            formatCalendarDate(
                date
            );
        const dayActivities =
            calendarActivities.filter(
                activity => {
                    const startDate =
                        activity.activity_date;
                    const endDate =
                        activity.end_date ||
                        activity.activity_date;
                    return (
                        dateString >= startDate &&
                        dateString <= endDate &&
                        pathMatchesCalendarSection(activity)
                    );
                }
            );
        const activityHTML =
            dayActivities
                .map(activity => {
                    const teamCode =
                        (activity.sections || []).map(team => team.code).filter(Boolean).join(", ") ||
                        activity.teams?.code || "";
                    const sectionCodes = teamCode ? teamCode.split(", ") : ["GENERAL"];
                    const [ink, background] = pathSectionColor(sectionCodes.length === 1 ? sectionCodes[0] : "GENERAL");
                    const ownSection =
                        pathIsOwnSectionActivity(activity);
                    return `
                        <button
                            type="button"
                            class="calendar-activity path-colored-activity${ownSection ? " calendar-activity-own-section" : ""}"
                            style="--path-section-ink:${ink};--path-section-bg:${background}"
                            data-activity-id="${escapeDashboardHTML(
                                activity.id
                            )}"
                            title="${escapeDashboardHTML(
                                ownSection ? `${activity.title} — Your section` : activity.title
                            )}"
                        >
                            <span class="calendar-activity-title">
                                ${escapeDashboardHTML(
                                    activity.title
                                )}
                            </span>
                            ${activity.status && activity.status !== "Scheduled" && pathActivityStatuses.includes(activity.status)
                                ? `<span class="path-activity-status">${escapeDashboardHTML(activity.status)}</span>` : ""}
                            ${
                                teamCode
                                    ? `<span class="calendar-activity-team">${sectionCodes.map(pathSectionDot).join("")}${escapeDashboardHTML(teamCode)}</span>`
                                    : ""
                            }
                        </button>
                    `;
                })
                .join("");
        const hasHiddenActivities = !dayActivities.length &&
            calendarActivities.some(activity =>
                dateString >= activity.activity_date &&
                dateString <= (activity.end_date || activity.activity_date)
            );
        const firstActivityId =
            dayActivities.length
                ? dayActivities[0].id
                : "";
        cells.push(`
            <div
                class="calendar-day ${
                    dateString === today
                        ? "calendar-day-today"
                        : ""
                } ${
                    dayActivities.length
                        ? "calendar-day-has-activity"
                        : ""
                }"
                data-date="${dateString}"
                ${hasHiddenActivities ? 'data-filtered-occupied="true"' : ''}
                ${
                    firstActivityId
                        ? `data-activity-id="${escapeDashboardHTML(
                            firstActivityId
                        )}"`
                        : ""
                }
                role="button"
                tabindex="0"
            >
                <div class="calendar-day-number">
                    ${day}
                </div>
                <div class="calendar-day-activities">
                    ${activityHTML}
                </div>
            </div>
        `);
    }
    calendarGrid.innerHTML =
        cells.join("");
}
// ============================================
// CALENDAR NAVIGATION
// ============================================
previousMonthBtn?.addEventListener(
    "click",
    async () => {
        calendarCurrentDate =
            new Date(
                calendarCurrentDate
                    .getFullYear(),
                calendarCurrentDate
                    .getMonth() - 1,
                1
            );
        await loadCalendarActivities();
    }
);
nextMonthBtn?.addEventListener(
    "click",
    async () => {
        calendarCurrentDate =
            new Date(
                calendarCurrentDate
                    .getFullYear(),
                calendarCurrentDate
                    .getMonth() + 1,
                1
            );
        await loadCalendarActivities();
    }
);
// ============================================
// LOAD ACTIVITY TEAM OPTIONS
// ============================================
async function loadActivityTeamOptions() {
    const response = await fetch("/api/teams", { cache: "no-store" });
    const teams = await response.json();
    if (!response.ok || !Array.isArray(teams)) {
        throw new Error(teams.error || "Unable to load sections.");
    }
    activityTeamChoices = teams;
}

function closeActivityDropdowns() {
    for (const type of ["Team", "Personnel"]) {
        activityControl(`activity${type}Panel`).hidden = true;
        activityControl(`activity${type}Toggle`).setAttribute("aria-expanded", "false");
    }
}

function renderActivitySelections() {
    const view = activityFormMode === "view";
    const teamLocked = view || !pathIsAdmin() || activitySaving;
    const all = activityControl("activityAllTeams");
    const allLabel = all.closest("label");
    if (allLabel && !allLabel.querySelector(".path-section-dot")) {
        all.insertAdjacentHTML("afterend", pathSectionDot("GENERAL"));
    }
    all.checked = selectedTeamIds.length === 0;
    all.disabled = teamLocked || !activitySectionsReady;
    activityControl("activityTeamLabel").textContent = selectedTeamIds.length
        ? selectedTeamIds.map(id => activityTeamChoices.find(t => String(t.id) === id)?.code || id).join(", ")
        : "All PMED / General";
    const teamOptions = activityControl("activityTeamOptions");
    const teamMarkup = activityTeamChoices
        .filter(t => !teamLocked || selectedTeamIds.includes(String(t.id)))
        .map(t => `<label class="activity-checkbox-option"><input type="checkbox" value="${escapeDashboardHTML(t.id)}" ${selectedTeamIds.includes(String(t.id)) ? "checked" : ""} ${teamLocked || !activitySectionsReady ? "disabled" : ""}><span>${pathSectionDot(t.code)}${escapeDashboardHTML(t.code)} - ${escapeDashboardHTML(t.name)}</span></label>`).join("");
    if (teamOptions.dataset.renderedMarkup !== teamMarkup) {
        const focusedValue = teamOptions.contains(document.activeElement) ? document.activeElement.value : null;
        teamOptions.innerHTML = teamMarkup;
        teamOptions.dataset.renderedMarkup = teamMarkup;
        if (focusedValue !== null) Array.from(teamOptions.querySelectorAll("input")).find(input => input.value === focusedValue)?.focus({ preventScroll: true });
    }
    const search = activityControl("activityPersonnelSearch").value.toLowerCase();
    const people = activityPeopleChoices.filter(p => String(p.full_name || "").toLowerCase().includes(search));
    activityControl("activityPersonnelOptions").innerHTML = people.map(p => `<label class="activity-checkbox-option"><input type="checkbox" value="${escapeDashboardHTML(p.id)}" ${selectedPersonnelIds.includes(String(p.id)) ? "checked" : ""} ${view || activitySaving || !activityOptionsReady ? "disabled" : ""}><span>${escapeDashboardHTML(p.full_name)}</span></label>`).join("") || '<div class="activity-dropdown-empty">No personnel found.</div>';
    activityControl("activityPersonnelLabel").textContent = selectedPersonnelIds.length ? selectedPersonnelIds.map(id => activityPeopleChoices.find(p => String(p.id) === id)?.full_name || id).join("\n") : "Select personnel";
    activityControl("activityPersonnelCount").textContent = `${selectedPersonnelIds.length} personnel selected`;
    const selectAll = activityControl("activitySelectAllPersonnel");
    selectAll.checked = activityPeopleChoices.length > 0 && activityPeopleChoices.every(p => selectedPersonnelIds.includes(String(p.id)));
    selectAll.indeterminate = selectedPersonnelIds.length > 0 && !selectAll.checked;
    selectAll.disabled = view || activitySaving || !activityOptionsReady;
    if (!view && !activityOptionsReady) {
        activityControl("activityPersonnelOptions").textContent = activityPersonnelError || "Loading personnel...";
    }
    saveActivityBtn.disabled = !activityOptionsReady || view || activitySaving;
}

function refreshActivityPersonnel(delay = 0) {
    clearTimeout(activityPersonnelTimer);
    const request = ++activityPersonnelRequest;
    const ids = [...selectedTeamIds].sort();
    const key = ids.join(",");
    activityOptionsReady = false;
    activityPersonnelError = "";
    function applyPeople(people) {
        if (request !== activityPersonnelRequest) return;
        activityPeopleChoices = people;
        selectedPersonnelIds = selectedPersonnelIds.filter(id => people.some(p => String(p.id) === id));
        activityOptionsReady = true;
        renderActivitySelections();
    }
    if (activityPersonnelCache.has(key)) {
        applyPeople(activityPersonnelCache.get(key));
        return;
    }
    renderActivitySelections();
    activityPersonnelTimer = setTimeout(async () => {
        try {
            const headers = await getAdminAuthHeaders(false);
            if (request !== activityPersonnelRequest) return;
            const response = await fetch(`/api/activity-personnel?teamIds=${encodeURIComponent(key)}`, { headers, cache: "no-store" });
            const people = await response.json();
            if (!response.ok || !Array.isArray(people)) throw new Error(people.error || "Unable to load personnel.");
            if (request !== activityPersonnelRequest) return;
            activityPersonnelCache.set(key, people);
            applyPeople(people);
        } catch (error) {
            if (request !== activityPersonnelRequest) return;
            activityPersonnelError = error.message + " Change sections to retry.";
            renderActivitySelections();
            console.error(error);
        }
    }, delay);
}

async function prepareActivitySelections(activity = null) {
    const generation = ++activityModalGeneration;
    clearTimeout(activityPersonnelTimer);
    activityPersonnelCache.clear();
    activitySectionsReady = false;
    activityPersonnelError = "";
    activitySaving = false;
    ++activityPersonnelRequest;
    activityOptionsReady = false;
    closeActivityDropdowns();
    activityControl("activityPersonnelSearch").value = "";
    selectedTeamIds = (activity?.team_ids || (activity?.team_id != null ? [activity.team_id] : [])).map(String);
    selectedPersonnelIds = (activity?.personnel_ids || []).map(String);
    activityPeopleChoices = activity?.personnel || [];
    pathSetActivityOffice();
    try {
        await loadActivityTeamOptions();
        if (generation !== activityModalGeneration) return;
        activitySectionsReady = true;
        if (activityFormMode === "view") renderActivitySelections();
        else refreshActivityPersonnel();
    } catch (error) {
        if (generation === activityModalGeneration) {
            activityControl("activityTeamOptions").textContent = error.message;
            console.error(error);
        }
    }
}

for (const type of ["Team", "Personnel"]) {
    activityControl(`activity${type}Toggle`).addEventListener("click", () => {
        const panel = activityControl(`activity${type}Panel`);
        const open = panel.hidden;
        closeActivityDropdowns();
        panel.hidden = !open;
        activityControl(`activity${type}Toggle`).setAttribute("aria-expanded", String(open));
    });
}
document.addEventListener("click", event => {
    if (!event.target.closest(".activity-multiselect")) closeActivityDropdowns();
});
activityControl("activityAllTeams").addEventListener("change", () => {
    if (!pathIsAdmin() || activityFormMode === "view" || activitySaving || !activitySectionsReady) return;
    selectedTeamIds = [];
    refreshActivityPersonnel(300);
});
activityControl("activityTeamOptions").addEventListener("change", event => {
    if (!pathIsAdmin() || activityFormMode === "view" || activitySaving || !activitySectionsReady) return;
    const input = event.target;
    if (input.type !== "checkbox") return;
    selectedTeamIds = input.checked ? [...new Set([...selectedTeamIds, input.value])] : selectedTeamIds.filter(id => id !== input.value);
    refreshActivityPersonnel(300);
});
activityControl("activityPersonnelOptions").addEventListener("change", event => {
    if (activityFormMode === "view" || activitySaving || !activityOptionsReady || event.target.type !== "checkbox") return;
    const input = event.target;
    selectedPersonnelIds = input.checked ? [...new Set([...selectedPersonnelIds, input.value])] : selectedPersonnelIds.filter(id => id !== input.value);
    renderActivitySelections();
});
activityControl("activitySelectAllPersonnel").addEventListener("change", event => {
    if (activityFormMode === "view" || activitySaving || !activityOptionsReady) return;
    selectedPersonnelIds = event.target.checked ? activityPeopleChoices.map(p => String(p.id)) : [];
    renderActivitySelections();
});
activityControl("activityPersonnelSearch").addEventListener("input", renderActivitySelections);

// ============================================
// ACTIVITY MODAL
// ============================================
function openActivityModalForAdd(
    date = ""
) {
    if (!pathCanCreateActivity()) return;
    activityFormMode =
        "add";
    selectedActivityId =
        null;
    activityForm?.reset();
    if (saveActivityBtn) saveActivityBtn.hidden = false;
    [activityTitleInput, activityDateInput, activityEndDateInput, activityDescriptionInput].forEach(input => {
        if (input) input.disabled = false;
    });
    pathSetupActivityDetails(null, true);
    prepareActivitySelections();
    activityModalTitle.textContent =
        "Add Activity";
    activityModalDescription.textContent =
        "Add an activity to the PMED calendar.";
    saveActivityBtn.textContent =
        "Save Activity";
    deleteActivityBtn.hidden =
        true;
    deleteActivityBtn.textContent =
        "Delete Activity";
    if (date) {
        activityDateInput.value =
            date;
        activityEndDateInput.value =
            date;
    }
    activityModal?.classList.add(
        "show"
    );
    document.body.style.overflow =
        "hidden";
    setTimeout(() => {
        activityTitleInput?.focus();
    }, 50);
}
function openActivityModalForEdit(
    activity
) {
    const editable = pathCanManageActivity(activity);
    activityFormMode = editable ? "edit" : "view";
    selectedActivityId =
        activity.id;
    activityTitleInput.value =
        activity.title || "";
    activityDateInput.value =
        activity.activity_date || "";
    activityEndDateInput.value =
        activity.end_date ||
        activity.activity_date ||
        "";
    activityDescriptionInput.value =
        activity.description || "";
    activityModalTitle.textContent =
        editable ? "Edit Activity" : "View Activity";
    activityModalDescription.textContent =
        editable ? "Update the selected calendar activity." : "Activity details (read-only).";
    saveActivityBtn.textContent =
        "Save Changes";
    deleteActivityBtn.hidden =
        !editable;
    deleteActivityBtn.textContent =
        "Delete Activity";
    if (saveActivityBtn) saveActivityBtn.hidden = !editable;
    [activityTitleInput, activityDateInput, activityEndDateInput, activityDescriptionInput].forEach(input => {
        if (input) input.disabled = !editable;
    });
    pathSetupActivityDetails(activity, editable);
    prepareActivitySelections(activity);
    activityModal?.classList.add(
        "show"
    );
    document.body.style.overflow =
        "hidden";
}
function closeActivityModalWindow() {
    pathCloseHistory();
    pathCurrentActivity = null;
    clearTimeout(activityPersonnelTimer);
    activityPersonnelCache.clear();
    activitySectionsReady = false;
    activitySaving = false;
    ++activityModalGeneration;
    ++activityPersonnelRequest;
    activityOptionsReady = false;
    closeActivityDropdowns();
    activityModal?.classList.remove(
        "show"
    );
    document.body.style.overflow =
        "";
    activityForm?.reset();
    selectedActivityId =
        null;
    activityFormMode =
        "add";
    deleteActivityBtn.hidden =
        true;
    saveActivityBtn.disabled =
        false;
}
addActivityBtn?.addEventListener(
    "click",
    () => {
        openActivityModalForAdd(
            formatCalendarDate(
                new Date()
            )
        );
        // Load section options in the background.
        // The modal opens immediately.

    }
);
calendarGrid?.addEventListener(
    "click",
    event => {
        const dayCell =
            event.target.closest(
                ".calendar-day[data-date]"
            );
        if (!dayCell) {
            return;
        }
        event.preventDefault();
        const directActivity =
            event.target.closest(
                ".calendar-activity[data-activity-id]"
            );
        const activityId =
            directActivity
                ?.dataset
                ?.activityId ||
            dayCell
                .dataset
                .activityId ||
            "";
        // Occupied date:
        // clicking anywhere in the whole date cell
        // opens the first activity for editing.
        if (activityId) {
            const activity =
                calendarActivities.find(
                    item =>
                        String(item.id) ===
                        String(activityId)
                );
            if (!activity) {
                console.warn(
                    "Calendar activity not found:",
                    activityId
                );
                return;
            }
            openActivityModalForEdit(
                activity
            );
            // The Edit modal includes Delete Activity.
            return;
        }
        // Empty date:
        // clicking anywhere adds a new activity
        // for that date.
        if (dayCell.dataset.filteredOccupied === "true") return;
        openActivityModalForAdd(
            dayCell.dataset.date
        );

    }
);
// Keyboard support for every date cell.
calendarGrid?.addEventListener(
    "keydown",
    event => {
        if (
            event.key !== "Enter" &&
            event.key !== " "
        ) {
            return;
        }
        const dayCell =
            event.target.closest(
                ".calendar-day[data-date]"
            );
        if (!dayCell) {
            return;
        }
        event.preventDefault();
        const activityId =
            dayCell.dataset
                .activityId ||
            "";
        if (activityId) {
            const activity =
                calendarActivities.find(
                    item =>
                        String(item.id) ===
                        String(activityId)
                );
            if (activity) {
                openActivityModalForEdit(
                    activity
                );
            }
            return;
        }
        if (dayCell.dataset.filteredOccupied === "true") return;
        openActivityModalForAdd(
            dayCell.dataset.date
        );

    }
);
closeActivityModal?.addEventListener(
    "click",
    () => { if (!activitySaving) closeActivityModalWindow(); }
);
cancelActivity?.addEventListener(
    "click",
    () => { if (!activitySaving) closeActivityModalWindow(); }
);
activityModal?.addEventListener(
    "click",
    event => {
        if (
            !activitySaving && event.target ===
            activityModal
        ) {
            closeActivityModalWindow();
        }
    }
);
// ============================================
// SAVE ACTIVITY
// ============================================
activityForm?.addEventListener(
    "submit",
    async event => {
        event.preventDefault();
        if (!pathCanCreateActivity() || activityFormMode === "view") return;
        if (activityFormMode === "edit") {
            const current = calendarActivities.find(a => String(a.id) === String(selectedActivityId));
            if (!pathCanManageActivity(current)) return;
        }
        const title =
            activityTitleInput
                .value
                .trim();
        const activityDate =
            activityDateInput
                .value;
        if (!activityOptionsReady || activitySaving || saveActivityBtn.disabled) return;
        const teamIds = [...selectedTeamIds];
        if (!pathIsAdmin() && (teamIds.length !== 1 || !pathCanManageSection(teamIds[0]))) {
            alert("You can only save activities for your assigned section.");
            return;
        }
        const personnelIds = [...selectedPersonnelIds];
        const venue = pathVenue.value.trim();
        const remarks = pathRemarks.value.trim();
        const status = pathDatesChanged() ? "Rescheduled" : pathStatus.value;
        if ((pathDatesChanged() || (pathCurrentActivity && status !== pathCurrentActivity.status && ["Cancelled", "Postponed"].includes(status))) && !remarks) {
            alert("Remarks are required for this change.");
            pathRemarks.focus();
            return;
        }
        const endDate =
            activityEndDateInput
                .value;
        const description =
            activityDescriptionInput
                .value
                .trim();
        if (
            !title ||
            !activityDate ||
            !endDate
        ) {
            alert(
                "Activity title, start date, and end date are required."
            );
            return;
        }
        if (
            endDate < activityDate
        ) {
            alert(
                "End date cannot be earlier than start date."
            );
            return;
        }
        try {
            activitySaving = true;
            renderActivitySelections();
            saveActivityBtn.textContent =
                "Saving...";
            const endpoint =
                activityFormMode === "edit"
                    ? `/api/activities/${encodeURIComponent(selectedActivityId)}`
                    : "/api/activities";
            const method =
                activityFormMode === "edit"
                    ? "PUT"
                    : "POST";
            const headers =
                await getAdminAuthHeaders();
            const response =
                await fetch(
                    endpoint,
                    {
                        method,
                        headers,
                        body:
                            JSON.stringify({
                                title,
                                activityDate,
                                endDate,
                                teamIds,
                                personnelIds,
                                description,
                                venue,
                                status,
                                ...(remarks ? { remarks } : {})
                            })
                    }
                );
            const result =
                await response.json();
            if (!response.ok) {
                throw new Error(
                    result.error ||
                    "Unable to save activity."
                );
            }
            const savedDate =
                activityDate;
            closeActivityModalWindow();
            calendarCurrentDate =
                new Date(
                    `${savedDate}T00:00:00`
                );
            await loadCalendarActivities();
        } catch (error) {
            console.error(
                "Save activity error:",
                error
            );
            alert(
                error.message
            );
        } finally {
            activitySaving = false;
            if (activityModal.classList.contains("show")) renderActivitySelections();
            if (
                activityFormMode ===
                "edit"
            ) {
                saveActivityBtn.textContent =
                    "Save Changes";
            } else {
                saveActivityBtn.textContent =
                    "Save Activity";
            }
        }
    }
);
// ============================================
// DELETE ACTIVITY
// ============================================
deleteActivityBtn?.addEventListener(
    "click",
    async () => {
        if (!selectedActivityId || activitySaving) {
            return;
        }
        const activityForPermission = calendarActivities.find(a => String(a.id) === String(selectedActivityId));
        if (!pathCanManageActivity(activityForPermission)) return;
        const selectedActivity =
            calendarActivities.find(
                item =>
                    String(item.id) ===
                    String(selectedActivityId)
            );
        if (!pathCanManageActivity(selectedActivity)) return;

        const activityName =
            selectedActivity?.title ||
            "this activity";
        const confirmed =
            confirm(
                `Are you sure you want to delete "${activityName}"?`
            );
        if (!confirmed) {
            return;
        }
        try {
            deleteActivityBtn.disabled =
                true;
            deleteActivityBtn.textContent =
                "Deleting...";
            const headers =
                await getAdminAuthHeaders(
                    false
                );
            const response =
                await fetch(
                    `/api/activities/${encodeURIComponent(selectedActivityId)}`,
                    {
                        method:
                            "DELETE",
                        headers
                    }
                );
            const result =
                await response.json();
            if (!response.ok) {
                throw new Error(
                    result.error ||
                    "Unable to delete activity."
                );
            }
            closeActivityModalWindow();
            await loadCalendarActivities();
        } catch (error) {
            console.error(
                "Delete activity error:",
                error
            );
            alert(
                error.message
            );
        } finally {
            deleteActivityBtn.disabled =
                false;
            deleteActivityBtn.textContent =
                "Delete Activity";
        }
    }
);
// ============================================
// ESCAPE
// ============================================
function escapeDashboardHTML(value) {
    if (
        value === null ||
        value === undefined
    ) {
        return "";
    }
    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}
// ============================================
// START
// ============================================
applyPathDashboardPermissions();
loadDashboard();
loadCalendarActivities();
// Verify the signed-in user's role and assigned section before enabling controls.
loadPathDashboardPermissions();