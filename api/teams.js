    // ============================================

// PATH - PMED Assignment and Team Hub

// TEAM PAGE SCRIPT

// ============================================

// ============================================

// GET TEAM FROM URL

// Example: team.html?team=IMS

// ============================================

const params =

    new URLSearchParams(

        window.location.search

    );

const teamCode =

    params.get("team");

// ============================================

// PAGE ELEMENTS

// ============================================

const teamCodeElement =

    document.getElementById("teamCode");

const teamNameElement =

    document.getElementById("teamName");

const tableBody =

    document.getElementById("teamTableBody");

const searchInput =

    document.getElementById("searchInput");

const employmentStatusFilter =

    document.getElementById(

        "employmentStatusFilter"

    );

const teamPermanentCount =

    document.getElementById("teamPermanentCount");

const teamContractualCount =

    document.getElementById("teamContractualCount");

const teamJobOrderCount =

    document.getElementById("teamJobOrderCount");

const teamPersonnelCount =

    document.getElementById("teamPersonnelCount");

const teamAssignmentCount =

    document.getElementById("teamAssignmentCount");

// ============================================

// SHOW TEAM INFO IMMEDIATELY FROM CACHE

// ============================================

function showCachedTeamInformation() {

    if (!teamCode) {

        return;

    }

    teamCodeElement.textContent =

        String(teamCode).toUpperCase() === "DIVISION"

            ? "Division"

            : String(teamCode).toUpperCase();

    teamNameElement.textContent = "";

    try {

        const cached =

            localStorage.getItem(

                "path_sidebar_teams"

            );

        if (!cached) {

            return;

        }

        const teams =

            JSON.parse(cached);

        if (!Array.isArray(teams)) {

            return;

        }

        const cachedTeam =

            teams.find(

                team =>

                    String(team.code)

                        .toUpperCase() ===

                    String(teamCode)

                        .toUpperCase()

            );

        if (!cachedTeam) {

            return;

        }

        teamCodeElement.textContent =

            String(cachedTeam.code)

                .toUpperCase() === "DIVISION"

                ? "Division"

                : cachedTeam.code;

        teamNameElement.textContent =

            cachedTeam.name || "";

        document.title =

            "P.A.T.H. | PMED Assignment and Team Hub";

    } catch (error) {

        console.error(

            "Cached team error:",

            error

        );

    }

}

// Show cached section name before network requests

showCachedTeamInformation();

// ============================================

// MODAL ELEMENTS

// ============================================

const addAssignmentBtn =

    document.getElementById("addAssignmentBtn");

const assignmentModal =

    document.getElementById("assignmentModal");

const closeAssignmentModal =

    document.getElementById("closeAssignmentModal");

const cancelAssignment =

    document.getElementById("cancelAssignment");

const assignmentForm =

    document.getElementById("assignmentForm");

const saveAssignment =

    document.getElementById("saveAssignment");

const modalTitle =

    document.querySelector(

        "#assignmentModal .modal-header h2"

    );

const modalDescription =

    document.querySelector(

        "#assignmentModal .modal-header p"

    );

// ============================================

// FORM INPUTS

// ============================================

const responsiblePersonInput =

    document.getElementById("responsiblePerson");

const employmentStatusInput =

    document.getElementById("employmentStatus");

const designationInput =

    document.getElementById("designation");

const functionsActivitiesInput =

    document.getElementById("functionsActivities");

// ============================================

// STATE

// ============================================

let assignments = [];

let assignmentsLoaded = false;

let modalMode = "add";

let selectedAssignmentId = null;

let personnelSequenceMap = new Map();

let reorderDraggedItem = null;

// Role and office permissions. Never grant write access until verified.
let currentProfile = null;
let selectedTeamId = null;
let permissionsReady = false;

function canManageSelectedOffice() {
    return canManageOffice(selectedTeamId);
}

function canManageOffice(officeId = selectedTeamId) {
    if (!permissionsReady || !currentProfile || officeId == null || officeId === "") return false;
    return pathCanManageSection(officeId);
}

function isSystemAdmin() {
    return permissionsReady && pathHasAdminAccess();
}

function applyOfficePermissions() {
    const canManage = canManageSelectedOffice();
    if (addAssignmentBtn) addAssignmentBtn.hidden = !canManage;
    const reorder = document.getElementById("reorderPersonnelBtn");
    if (reorder) reorder.hidden = !canManage;
    updateReorderPersonnelButtonState();

    // Sidebar account administration is reserved for system administrators.
    document.querySelectorAll("a").forEach(link => {
        const label = (link.textContent || "").trim().toLowerCase();
        const href = (link.getAttribute("href") || "").toLowerCase();
        if (label.includes("manage users") || href.includes("manage-users")) {
            const navItem = link.closest("li") || link;
            navItem.hidden = !isSystemAdmin();
        }
    });
}

async function loadOfficePermissions() {
    permissionsReady = false;
    currentProfile = null;
    applyOfficePermissions();
    try {
        if (!(await pathAuthReady)) throw new Error("Unable to verify section permissions.");
        const profile = getPathPermissions();
        if (!profile) throw new Error("Invalid account role.");
        currentProfile = profile;
        permissionsReady = true;
    } catch (error) {
        console.error("Office permissions error:", error);
    }
    applyOfficePermissions();
}


// ============================================

// RESPONSIBLE PERSON NAME FORMAT

// Required: Given Name(s) + Middle Initial + Last Name

// Optional suffix/extension: Jr., Sr., II, III, IV, V

// Example: Ulysses B. Peralta Jr.

// ============================================

function titleCasePersonNamePart(value) {

    return String(value || "")

        .toLowerCase()

        .replace(

            /(^|[-'’])([\p{L}])/gu,

            (match, separator, letter) =>

                separator + letter.toUpperCase()

        );

}

function normalizePersonSuffix(value) {

    const cleanSuffix =

        String(value || "")

            .trim()

            .replace(/\./g, "")

            .toUpperCase();

    const suffixMap = {

        JR: "Jr.",

        SR: "Sr.",

        II: "II",

        III: "III",

        IV: "IV",

        V: "V"

    };

    return suffixMap[cleanSuffix] || "";

}

function parseResponsiblePersonName(value) {

    const cleanValue =

        String(value || "")

            .trim()

            .replace(/\s+/g, " ");

    const parts =

        cleanValue.split(" ");

    if (parts.length < 3) {

        return {

            valid: false,

            formatted: cleanValue

        };

    }

    // ========================================

    // OPTIONAL SUFFIX / NAME EXTENSION

    // ========================================

    let suffix = "";

    const possibleSuffix =

        normalizePersonSuffix(

            parts[parts.length - 1]

        );

    if (possibleSuffix) {

        suffix = possibleSuffix;

        parts.pop();

    }

    // A valid name must still contain:

    // Given Name + Middle Initial + Last Name

    if (parts.length < 3) {

        return {

            valid: false,

            formatted: cleanValue

        };

    }

    let middleInitialIndex =

        -1;

    for (

        let index = 1;

        index < parts.length - 1;

        index += 1

    ) {

        if (

            /^[\p{L}]\.?$/u.test(

                parts[index]

            )

        ) {

            middleInitialIndex =

                index;

            break;

        }

    }

    if (middleInitialIndex === -1) {

        return {

            valid: false,

            formatted: cleanValue

        };

    }

    const givenNames =

        parts.slice(

            0,

            middleInitialIndex

        );

    const surnames =

        parts.slice(

            middleInitialIndex + 1

        );

    const validNamePart =

        /^[\p{L}][\p{L}'’\-]*$/u;

    const namesAreValid =

        givenNames.length > 0 &&

        surnames.length > 0 &&

        givenNames.every(

            part =>

                validNamePart.test(part)

        ) &&

        surnames.every(

            part =>

                validNamePart.test(part)

        );

    if (!namesAreValid) {

        return {

            valid: false,

            formatted: cleanValue

        };

    }

    const middleInitial =

        parts[middleInitialIndex]

            .replace(".", "")

            .toUpperCase() +

        ".";

    const formattedParts =

        [

            ...givenNames.map(

                titleCasePersonNamePart

            ),

            middleInitial,

            ...surnames.map(

                titleCasePersonNamePart

            )

        ];

    if (suffix) {

        formattedParts.push(

            suffix

        );

    }

    return {

        valid: true,

        formatted:

            formattedParts.join(" ")

    };

}

if (responsiblePersonInput) {

    responsiblePersonInput.placeholder =

        "e.g., Juan D. La Cruz Jr.";

    // Visible name-format guide under the input

    if (

        !document.getElementById(

            "responsiblePersonGuide"

        )

    ) {

        const guide =

            document.createElement("small");

        guide.id =

            "responsiblePersonGuide";

        guide.className =

            "field-guide";

        guide.textContent =

            "Format: Given Name(s) + Middle Initial + Last Name + optional suffix (Jr., Sr., II, III, IV, V).";

        responsiblePersonInput

            .insertAdjacentElement(

                "afterend",

                guide

            );

    }

    responsiblePersonInput.addEventListener(

        "input",

        () => {

            responsiblePersonInput

                .setCustomValidity("");

        }

    );

    responsiblePersonInput.addEventListener(

    "blur",

    () => {

        const parsedName =

            parseResponsiblePersonName(

                responsiblePersonInput.value

            );

        if (parsedName.valid) {

            responsiblePersonInput.value =

                        parsedName.formatted;

                }

            }

        );

        }

// ============================================

// LAST RESPONSIBLE PERSON PER SECTION

// ============================================

function getLastPersonCacheKey() {

    return `path_last_responsible_person\_${String(

        teamCode || ""

    ).toUpperCase()}`;

}

function saveLastResponsiblePerson(name) {

    if (

        !teamCode ||

        !name

    ) {

        return;

    }

    localStorage.setItem(

        getLastPersonCacheKey(),

        String(name).trim()

    );

}

function getLastResponsiblePerson() {

    if (!teamCode) {

        return "";

    }

    const cached =

        localStorage.getItem(

            getLastPersonCacheKey()

        );

    if (cached) {

        return cached;

    }

    if (

        Array.isArray(assignments) &&

        assignments.length

    ) {

        return (

            assignments[0]

                ?.personnel

                ?.full_name ||

            ""

        );

    }

    return "";

}

function getEmploymentStatusForPerson(name) {

    const normalizedName =

        normalizePersonName(name);

    if (!normalizedName) {

        return "";

    }

    const match =

        assignments.find(record => {

            return (

                normalizePersonName(

                    record.personnel?.full_name

                ) === normalizedName

            );

        });

    return (

        match?.personnel?.employment_status ||

        ""

    );

}

// ============================================

// LOAD TEAM

// ============================================

async function loadTeam() {

    if (!teamCode) {

        teamCodeElement.textContent =

            "Team Not Found";

        teamNameElement.textContent =

            "No team was selected.";

        tableBody.innerHTML = `

            <tr>

                <td

                    colspan="4"

                    class="empty-state"

                >

                    No team selected.

                </td>

            </tr>

        `;

        return;

    }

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

                "Unable to load teams."

            );

        }

        if (!Array.isArray(teams)) {

            throw new Error(

                "Invalid teams response."

            );

        }

        const currentTeam =

            teams.find(

                team =>

                    String(team.code)

                        .toUpperCase() ===

                    String(teamCode)

                        .toUpperCase()

            );

        if (!currentTeam) {

            teamCodeElement.textContent =

                "Team Not Found";

            teamNameElement.textContent =

                "The selected team does not exist.";

            return;

        }

        localStorage.setItem(

            "path_sidebar_teams",

            JSON.stringify(teams)

        );

        teamCodeElement.textContent =

            String(currentTeam.code)

                .toUpperCase() === "DIVISION"

                ? "Division"

                : currentTeam.code;

        teamNameElement.textContent =

            currentTeam.name;

        document.title =

            "P.A.T.H. | PMED Assignment and Team Hub";

        selectedTeamId = currentTeam.id;
        ensureReorderPersonnelUI();
        applyOfficePermissions();
        await loadAssignments();

    } catch (error) {

        console.error(

            "Load team error:",

            error

        );

        tableBody.innerHTML = `

            <tr>

                <td

                    colspan="4"

                    class="empty-state"

                >

                    ${escapeHTML(error.message)}

                </td>

            </tr>

        `;

    }

}

// ============================================

// SECTION STATISTICS

// Unique personnel are counted once per section,

// while Total Assignments counts every assignment row.

// ============================================

function updateTeamStatistics(records = assignments) {

    const uniquePersonnel =

        new Map();

    (Array.isArray(records) ? records : [])

        .forEach(record => {

            const personnel =

                record?.personnel || {};

            const personnelId =

                personnel.id ??

                record?.personnel_id ??

                "";

            const fullName =

                String(

                    personnel.full_name || ""

                )

                    .trim()

                    .toLowerCase()

                    .replace(/[.,]/g, "")

                    .replace(/\s+/g, " ");

            const key =

                personnelId

                    ? `id:${personnelId}`

                    : fullName

                        ? `name:${fullName}`

                        : "";

            if (!key || uniquePersonnel.has(key)) {

                return;

            }

            uniquePersonnel.set(

                key,

                String(

                    personnel.employment_status || ""

                )

                    .trim()

                    .toLowerCase()

            );

        });

    let permanent = 0;

    let contractual = 0;

    let jobOrder = 0;

    uniquePersonnel.forEach(status => {

        if (status === "permanent") {

            permanent += 1;

        } else if (status === "contractual") {

            contractual += 1;

        } else if (

            status === "job order" ||

            status === "job-order" ||

            status === "joborder"

        ) {

            jobOrder += 1;

        }

    });

    if (teamPermanentCount) {

        teamPermanentCount.textContent =

            String(permanent);

    }

    if (teamContractualCount) {

        teamContractualCount.textContent =

            String(contractual);

    }

    if (teamJobOrderCount) {

        teamJobOrderCount.textContent =

            String(jobOrder);

    }

    if (teamPersonnelCount) {

        teamPersonnelCount.textContent =

            String(uniquePersonnel.size);

    }

    if (teamAssignmentCount) {

        teamAssignmentCount.textContent =

            String(

                Array.isArray(records)

                    ? records.length

                    : 0

            );

    }

}

// ============================================

// LOAD ASSIGNMENTS

// ============================================

async function loadAssignments() {

    if (!teamCode) {

        return;

    }

    assignmentsLoaded =

        false;

    updateReorderPersonnelButtonState();

    tableBody.innerHTML = `

        <tr>

            <td

                colspan="4"

                class="empty-state"

            >

                Loading assignments...

            </td>

        </tr>

    `;

    try {

        const response =

            await fetch(

                `/api/assignments?team=${encodeURIComponent(teamCode)}`

            );

        const result =

            await response.json();

        if (!response.ok) {

            throw new Error(

                result.error ||

                "Unable to load assignments."

            );

        }

        assignments =

            Array.isArray(result)

                ? result

                : [];

        updateTeamStatistics(assignments);

        await loadPersonnelSequence();

        assignmentsLoaded =

            true;

        updateReorderPersonnelButtonState();

        applyAssignmentFilters();

    } catch (error) {

        assignmentsLoaded =

            false;

        updateReorderPersonnelButtonState();

        console.error(

            "Load assignments error:",

            error

        );

        tableBody.innerHTML = `

            <tr>

                <td

                    colspan="4"

                    class="empty-state"

                >

                    ${escapeHTML(error.message)}

                </td>

            </tr>

        `;

    }

}

// ============================================

// NORMALIZE ACTIVITY DISPLAY INDENTATION

// Keeps line breaks, removes leading spaces/tabs

// ============================================

function normalizeActivityDisplay(value) {

    return String(value || "")

        .replace(/\r\n/g, "\n")

        .split("\n")

        .map(line => line.trimStart())

        .join("\n")

        .trim();

}

// ============================================

// PERSONNEL DISPLAY SEQUENCE

// ============================================

async function loadPersonnelSequence() {

    personnelSequenceMap =

        new Map();

    if (!teamCode) {

        return;

    }

    try {

        const response =

            await fetch(

                `/api/personnel-sequence?team=${encodeURIComponent(teamCode)}`,

                {

                    cache: "no-store"

                }

            );

        const result =

            await response.json();

        if (!response.ok) {

            throw new Error(

                result.error ||

                "Unable to load personnel sequence."

            );

        }

        const rows =

            Array.isArray(result)

                ? result

                : [];

        rows.forEach(row => {

            personnelSequenceMap.set(

                String(row.personnel_id),

                Number(row.display_order)

            );

        });

    } catch (error) {

        console.error(

            "Personnel sequence error:",

            error

        );

    }

}

function getPersonnelSequence(record) {

    const personnelId =

        record?.personnel?.id ||

        record?.personnel_id;

    if (

        personnelId !== null &&

        personnelId !== undefined &&

        personnelSequenceMap.has(

            String(personnelId)

        )

    ) {

        return personnelSequenceMap.get(

            String(personnelId)

        );

    }

    return Number.MAX_SAFE_INTEGER;

}

function sortAssignmentsByPersonnelSequence(records) {

    const originalPersonPosition =

        new Map();

    records.forEach((record, index) => {

        const personnelId =

            String(

                record?.personnel?.id ||

                record?.personnel_id ||

                ""

            );

        if (

            personnelId &&

            !originalPersonPosition.has(

                personnelId

            )

        ) {

            originalPersonPosition.set(

                personnelId,

                index

            );

        }

    });

    return [...records].sort(

        (a, b) => {

            const aOrder =

                getPersonnelSequence(a);

            const bOrder =

                getPersonnelSequence(b);

            if (aOrder !== bOrder) {

                return aOrder - bOrder;

            }

            const aId =

                String(

                    a?.personnel?.id ||

                    a?.personnel_id ||

                    ""

                );

            const bId =

                String(

                    b?.personnel?.id ||

                    b?.personnel_id ||

                    ""

                );

            return (

                (originalPersonPosition.get(aId) ?? 0) -

                (originalPersonPosition.get(bId) ?? 0)

            );

        }

    );

}

// ============================================

// REORDER PERSONNEL MODAL

// ADMIN OR ASSIGNED SECTION EDITOR

// ============================================

function ensureReorderPersonnelUI() {

    if (

        !canManageSelectedOffice() || !addAssignmentBtn ||

        document.getElementById(

            "reorderPersonnelBtn"

        )

    ) {

        return;

    }

    const reorderButton =

        document.createElement(

            "button"

        );

    reorderButton.type =

        "button";

    reorderButton.id =

        "reorderPersonnelBtn";

    reorderButton.className =

        "reorder-personnel-button";

    reorderButton.textContent =

        "Reorder Personnel";

    reorderButton.disabled =

        true;

    reorderButton.title =

        "Loading personnel...";

    addAssignmentBtn.parentElement

        ?.insertBefore(

            reorderButton,

            addAssignmentBtn

        );

    const overlay =

        document.createElement(

            "div"

        );

    overlay.className =

        "reorder-modal-overlay";

    overlay.id =

        "reorderPersonnelModal";

    overlay.innerHTML = `

        <section

            class="reorder-modal-card"

            role="dialog"

            aria-modal="true"

            aria-labelledby="reorderPersonnelTitle"

        >

            <div class="reorder-modal-header">

                <div>

                    <h2 id="reorderPersonnelTitle">

                        Reorder Personnel

                    </h2>

                    <p>

                        Drag responsible persons into the preferred display order.

                    </p>

                </div>

                <button

                    type="button"

                    class="reorder-modal-close"

                    id="closeReorderPersonnel"

                    aria-label="Close"

                >

                    &times;

                </button>

            </div>

            <div

                class="reorder-personnel-list"

                id="reorderPersonnelList"

            ></div>

            <div class="reorder-modal-actions">

                <button

                    type="button"

                    class="reorder-cancel-button"

                    id="cancelReorderPersonnel"

                >

                    Cancel

                </button>

                <button

                    type="button"

                    class="reorder-save-button"

                    id="saveReorderPersonnel"

                >

                    Save Order

                </button>

            </div>

        </section>

    `;

    document.body.appendChild(

        overlay

    );

    reorderButton.addEventListener(

        "click",

        openReorderPersonnelModal

    );

    document

        .getElementById(

            "closeReorderPersonnel"

        )

        ?.addEventListener(

            "click",

            closeReorderPersonnelModal

        );

    document

        .getElementById(

            "cancelReorderPersonnel"

        )

        ?.addEventListener(

            "click",

            closeReorderPersonnelModal

        );

    document

        .getElementById(

            "saveReorderPersonnel"

        )

        ?.addEventListener(

            "click",

            saveReorderPersonnelOrder

        );

    overlay.addEventListener(

        "click",

        event => {

            if (event.target === overlay) {

                closeReorderPersonnelModal();

            }

        }

    );

    updateReorderPersonnelButtonState();

}

function getOrderedPersonnelGroups() {

    const orderedAssignments =

        sortAssignmentsByPersonnelSequence(

            assignments

        );

    return groupAssignmentsByPerson(

        orderedAssignments

    )

        .map(group => {

            const firstRecord =

                group.records[0] || {};

            return {

                personnelId:

                    firstRecord.personnel?.id ||

                    firstRecord.personnel_id ||

                    "",

                fullName:

                    group.fullName

            };

        })

        .filter(

            group =>

                group.personnelId

        );

}

function renderReorderPersonnelList() {

    const list =

        document.getElementById(

            "reorderPersonnelList"

        );

    if (!list) {

        return;

    }

    const groups =

        getOrderedPersonnelGroups();

    if (!groups.length) {

        list.innerHTML = `

            <div class="reorder-empty-state">

                No personnel found in this section.

            </div>

        `;

        return;

    }

    list.innerHTML =

        groups

            .map(

                (group, index) => `

                    <div

                        class="reorder-personnel-item"

                        draggable="true"

                        data-personnel-id="${escapeHTML(

                            group.personnelId

                        )}"

                    >

                        <span

                            class="reorder-drag-handle"

                            aria-hidden="true"

                        >

                            ⠿

                        </span>

                        <span class="reorder-position">

                            ${index + 1}

                        </span>

                        <span class="reorder-person-name">

                            ${escapeHTML(

                                group.fullName

                            )}

                        </span>

                    </div>

                `

            )

            .join("");

    list

        .querySelectorAll(

            ".reorder-personnel-item"

        )

        .forEach(item => {

            item.addEventListener(

                "dragstart",

                handleReorderDragStart

            );

            item.addEventListener(

                "dragend",

                handleReorderDragEnd

            );

            item.addEventListener(

                "dragover",

                handleReorderDragOver

            );

            item.addEventListener(

                "drop",

                handleReorderDrop

            );

        });

}

function updateReorderPersonnelButtonState() {

    const reorderButton =

        document.getElementById(

            "reorderPersonnelBtn"

        );

    if (!reorderButton) {

        return;

    }

    reorderButton.disabled =

        !canManageSelectedOffice() || !assignmentsLoaded;

    reorderButton.title =

        assignmentsLoaded

            ? "Reorder personnel"

            : "Loading personnel...";

}

function openReorderPersonnelModal() {
    if (!canManageSelectedOffice()) return;

    if (!assignmentsLoaded) {

        return;

    }

    ensureReorderPersonnelUI();

    renderReorderPersonnelList();

    const modal =

        document.getElementById(

            "reorderPersonnelModal"

        );

    modal?.classList.add(

        "show"

    );

    document.body.style.overflow =

        "hidden";

}

function closeReorderPersonnelModal() {

    const modal =

        document.getElementById(

            "reorderPersonnelModal"

        );

    modal?.classList.remove(

        "show"

    );

    document.body.style.overflow =

        "";

    reorderDraggedItem =

        null;

}

function updateReorderPositionNumbers() {

    document

        .querySelectorAll(

            "#reorderPersonnelList .reorder-personnel-item"

        )

        .forEach(

            (item, index) => {

                const position =

                    item.querySelector(

                        ".reorder-position"

                    );

                if (position) {

                    position.textContent =

                        String(index + 1);

                }

            }

        );

}

function handleReorderDragStart(event) {

    reorderDraggedItem =

        event.currentTarget;

    event.currentTarget

        .classList

        .add(

            "dragging"

        );

    event.dataTransfer.effectAllowed =

        "move";

    event.dataTransfer.setData(

        "text/plain",

        event.currentTarget

            .dataset

            .personnelId || ""

    );

}

function handleReorderDragEnd(event) {

    event.currentTarget

        .classList

        .remove(

            "dragging"

        );

    document

        .querySelectorAll(

            ".reorder-personnel-item.drag-over"

        )

        .forEach(item => {

            item.classList.remove(

                "drag-over"

            );

        });

    reorderDraggedItem =

        null;

    updateReorderPositionNumbers();

}

function handleReorderDragOver(event) {

    event.preventDefault();

    if (

        !reorderDraggedItem ||

        reorderDraggedItem ===

            event.currentTarget

    ) {

        return;

    }

    const currentItem =

        event.currentTarget;

    const rect =

        currentItem

            .getBoundingClientRect();

    const placeAfter =

        event.clientY >

        rect.top +

        rect.height / 2;

    const list =

        currentItem.parentElement;

    if (!list) {

        return;

    }

    if (placeAfter) {

        list.insertBefore(

            reorderDraggedItem,

            currentItem.nextSibling

        );

    } else {

        list.insertBefore(

            reorderDraggedItem,

            currentItem

        );

    }

    updateReorderPositionNumbers();

}

function handleReorderDrop(event) {

    event.preventDefault();

    updateReorderPositionNumbers();

}

async function saveReorderPersonnelOrder() {
    if (!canManageSelectedOffice()) return;

    const saveButton =

        document.getElementById(

            "saveReorderPersonnel"

        );

    const items =

        Array.from(

            document.querySelectorAll(

                "#reorderPersonnelList .reorder-personnel-item"

            )

        );

    const personnelIds =

        items

            .map(

                item =>

                    item.dataset.personnelId

            )

            .filter(Boolean);

    if (!personnelIds.length) {

        closeReorderPersonnelModal();

        return;

    }

    try {

        if (saveButton) {

            saveButton.disabled =

                true;

            saveButton.textContent =

                "Saving...";

        }

        const headers =

            await getAdminAuthHeaders();

        const response =

            await fetch(

                "/api/personnel-sequence",

                {

                    method: "PUT",

                    headers,

                    body:

                        JSON.stringify({

                            teamCode,

                            personnelIds

                        })

                }

            );

        const result =

            await response.json();

        if (!response.ok) {

            throw new Error(

                result.error ||

                "Unable to save personnel order."

            );

        }

        await loadPersonnelSequence();

        closeReorderPersonnelModal();

        applyAssignmentFilters();

    } catch (error) {

        console.error(

            "Save personnel order error:",

            error

        );

        alert(

            error.message

        );

    } finally {

        if (saveButton) {

            saveButton.disabled =

                false;

            saveButton.textContent =

                "Save Order";

        }

    }

}

// ============================================

// DISPLAY ASSIGNMENTS

// ============================================

function normalizePersonName(name) {

    return String(name || "")

        .trim()

        .toLowerCase()

        .replace(/[.,]/g, "")

        .replace(/\s+/g, " ");

}

function groupAssignmentsByPerson(records) {

    const groups = new Map();

    records.forEach(record => {

        const personnel =

            record.personnel || {};

        const fullName =

            personnel.full_name || "";

        const key =

            personnel.id != null || record.personnel_id != null
            ? `personnel-${personnel.id ?? record.personnel_id}`
            : `assignment-${record.id}`;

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

function renderAssignments(records) {

    closeAllActionMenus();

    if (!records.length) {

        tableBody.innerHTML = `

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

    const orderedRecords =

        sortAssignmentsByPersonnelSequence(

            records

        );

    const groupedRecords =

        groupAssignmentsByPerson(

            orderedRecords

        );

    tableBody.innerHTML =

        groupedRecords

            .map(group => {

                const rowCount =

                    group.records.length;

                return group.records

                    .map(

                        (record, index) => {

                            const personnel =

                                record.personnel || {};

                            const designation =

                                record.designation ||

                                personnel.designation ||

                                "";

                            const functionsActivities =

                                record.functions_activities || "";

                            const responsiblePersonCell =

                                index === 0

                                    ? `

                                        <td

                                            rowspan="${rowCount}"

                                            class="grouped-person-cell"

                                        >

                                            ${escapeHTML(

                                                group.fullName

                                            )}
                                            ${isSystemAdmin() && (personnel.id ?? record.personnel_id) != null ? `
                                                <div style="margin-top:8px">
                                                    <button type="button" class="remove-personnel-action" data-personnel-id="${escapeHTML(String(personnel.id ?? record.personnel_id))}" style="color:#b91c1c;background:transparent;border:1px solid #b91c1c;border-radius:5px;padding:5px 8px;cursor:pointer;font-size:12px">Remove Personnel</button>
                                                </div>` : ""}

                                        </td>

                                    `

                                    : "";

                            return `

                                <tr>

                                    ${responsiblePersonCell}

                                    <td>

                                        ${escapeHTML(

                                            designation

                                        )}

                                    </td>

                                    <td class="functions-activities-cell">${escapeHTML(

                                        normalizeActivityDisplay(

                                            functionsActivities

                                        )

                                    )}</td>

                                    <td class="actions-cell">

                                        <div class="actions-dropdown">

                                            <button

                                                type="button"

                                                class="action-button"

                                                data-id="${record.id}"

                                            >

                                                Actions

                                                <span class="action-arrow">

                                                    ▾

                                                </span>

                                            </button>

                                            <div

                                                class="actions-menu"

                                                data-menu-id="${record.id}"

                                            >

                                                <button

                                                    type="button"

                                                    class="actions-menu-item view-action"

                                                    data-id="${record.id}"

                                                >

                                                    View

                                                </button>

                                                ${canManageSelectedOffice() ? `
<button

                                                    type="button"

                                                    class="actions-menu-item edit-action"

                                                    data-id="${record.id}"

                                                >

                                                    Edit

                                                </button>

                                                <button

                                                    type="button"

                                                    class="actions-menu-item delete-action"

                                                    data-id="${record.id}"

                                                >

                                                    Delete

                                                </button>
                                    ` : ""}

                                            </div>

                                        </div>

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

// SEARCH + EMPLOYMENT STATUS FILTER

// ============================================

function applyAssignmentFilters() {

    const keyword =

        String(

            searchInput?.value || ""

        )

            .toLowerCase()

            .trim();

    const selectedStatus =

        String(

            employmentStatusFilter?.value || ""

        )

            .toLowerCase()

            .trim();

    const filteredAssignments =

        assignments.filter(record => {

            const personnel =

                record.personnel || {};

            const name =

                String(

                    personnel.full_name || ""

                )

                    .toLowerCase();

            const employmentStatus =

                String(

                    personnel.employment_status || ""

                )

                    .toLowerCase();

            const designation =

                String(

                    record.designation ||

                    personnel.designation ||

                    ""

                )

                    .toLowerCase();

            const activity =

                String(

                    record.functions_activities || ""

                )

                    .toLowerCase();

            const matchesKeyword =

                !keyword ||

                name.includes(keyword) ||

                employmentStatus.includes(keyword) ||

                designation.includes(keyword) ||

                activity.includes(keyword);

            const matchesStatus =

                !selectedStatus ||

                employmentStatus === selectedStatus;

            return (

                matchesKeyword &&

                matchesStatus

            );

        });

    renderAssignments(

        filteredAssignments

    );

}

if (searchInput) {

    searchInput.addEventListener(

        "input",

        applyAssignmentFilters

    );

}

if (employmentStatusFilter) {

    employmentStatusFilter.addEventListener(

        "change",

        applyAssignmentFilters

    );

}

// ============================================

// OPEN ADD MODAL

// ============================================

function openAddAssignmentModal() {
    if (!canManageSelectedOffice()) return;

    modalMode = "add";

    selectedAssignmentId = null;

    assignmentForm.reset();

    responsiblePersonInput.value =

        getLastResponsiblePerson();

    employmentStatusInput.value =

        getEmploymentStatusForPerson(

            responsiblePersonInput.value

        );

    responsiblePersonInput.disabled =

        false;

    employmentStatusInput.disabled =

        false;

    designationInput.disabled =

        false;

    functionsActivitiesInput.disabled =

        false;

    modalTitle.textContent =

        "Add Assignment";

    modalDescription.textContent =

        "Add a new personnel assignment for the selected team.";

    saveAssignment.style.display =

        "inline-block";

    saveAssignment.textContent =

        "Save Assignment";

    showModal();

}

// ============================================

// OPEN VIEW MODAL

// ============================================

async function openViewAssignment(id) {

    try {

        const assignment =

            await fetchAssignment(id);

        modalMode = "view";

        selectedAssignmentId = id;

        responsiblePersonInput.value =

            assignment.personnel?.full_name || "";

        employmentStatusInput.value =

            assignment.personnel?.employment_status || "";

        designationInput.value =

            assignment.designation ||

            assignment.personnel?.designation ||

            "";

        functionsActivitiesInput.value =

            assignment.functions_activities || "";

        responsiblePersonInput.disabled = true;

        employmentStatusInput.disabled = true;

        designationInput.disabled = true;

        functionsActivitiesInput.disabled = true;

        modalTitle.textContent =

            "View Assignment";

        modalDescription.textContent =

            "View personnel assignment information.";

        saveAssignment.style.display =

            "none";

        showModal();

    } catch (error) {

        console.error(

            "View assignment error:",

            error

        );

        alert(error.message);

    }

}

// ============================================

// OPEN EDIT MODAL

// ============================================

async function openEditAssignment(id) {
    if (!canManageSelectedOffice()) return;

    try {

        const assignment =

            await fetchAssignment(id);

        modalMode = "edit";

        selectedAssignmentId = id;

        responsiblePersonInput.value =

            assignment.personnel?.full_name || "";

        employmentStatusInput.value =

            assignment.personnel?.employment_status || "";

        designationInput.value =

            assignment.designation ||

            assignment.personnel?.designation ||

            "";

        functionsActivitiesInput.value =

            assignment.functions_activities || "";

        responsiblePersonInput.disabled = !isSystemAdmin();

        employmentStatusInput.disabled = !isSystemAdmin();

        designationInput.disabled = false;

        functionsActivitiesInput.disabled = false;

        modalTitle.textContent =

            "Edit Assignment";

        modalDescription.textContent =

            "Update personnel assignment information.";

        saveAssignment.style.display =

            "inline-block";

        saveAssignment.textContent =

            "Update Assignment";

        showModal();

    } catch (error) {

        console.error(

            "Edit assignment error:",

            error

        );

        alert(error.message);

    }

}

// ============================================

// FETCH ONE ASSIGNMENT

// ============================================

async function fetchAssignment(id) {

    const response =

        await fetch(

            `/api/assignments/${encodeURIComponent(id)}`

        );

    const result =

        await response.json();

    if (!response.ok) {

        throw new Error(

            result.error ||

            "Unable to load assignment."

        );

    }

    return result;

}

// ============================================

// SHOW MODAL

// ============================================

function showModal() {

    if (!assignmentModal) {

        return;

    }

    closeAllActionMenus();

    assignmentModal.classList.add(

        "show"

    );

    document.body.style.overflow =

        "hidden";

    setTimeout(() => {

        if (

            modalMode !== "view" &&

            responsiblePersonInput

        ) {

            responsiblePersonInput.focus();

        }

    }, 50);

}

// ============================================

// CLOSE MODAL

// ============================================

function closeModal() {

    if (!assignmentModal) {

        return;

    }

    assignmentModal.classList.remove(

        "show"

    );

    document.body.style.overflow =

        "";

    assignmentForm.reset();

    responsiblePersonInput.disabled =

        false;

    employmentStatusInput.disabled =

        false;

    designationInput.disabled =

        false;

    functionsActivitiesInput.disabled =

        false;

    saveAssignment.style.display =

        "inline-block";

    saveAssignment.disabled =

        false;

    saveAssignment.textContent =

        "Save Assignment";

    modalMode = "add";

    selectedAssignmentId = null;

}

// ============================================

// MODAL EVENTS

// ============================================

if (addAssignmentBtn) {

    addAssignmentBtn.addEventListener(

        "click",

        openAddAssignmentModal

    );

}

if (closeAssignmentModal) {

    closeAssignmentModal.addEventListener(

        "click",

        closeModal

    );

}

if (cancelAssignment) {

    cancelAssignment.addEventListener(

        "click",

        closeModal

    );

}

if (assignmentModal) {

    assignmentModal.addEventListener(

        "click",

        event => {

            if (

                event.target ===

                assignmentModal

            ) {

                closeModal();

            }

        }

    );

}

document.addEventListener(

    "keydown",

    event => {

        if (

            event.key === "Escape" &&

            assignmentModal

                ?.classList

                .contains("show")

        ) {

            closeModal();

        }

        if (

            event.key === "Escape"

        ) {

            closeAllActionMenus();

            closeReorderPersonnelModal();

        }

    }

);

// ============================================

// ADD OR UPDATE ASSIGNMENT

// ============================================

if (assignmentForm) {

    assignmentForm.addEventListener(

        "submit",

        async event => {

            event.preventDefault();

            if (modalMode === "view" || !canManageSelectedOffice()) {

                return;

            }

            let responsiblePerson =

                responsiblePersonInput

                    .value

                    .trim();

            // ============================================

            // RESPONSIBLE PERSON FORMAT VALIDATION

            // ============================================

            if (modalMode === "add") {

                const parsedName =

                    parseResponsiblePersonName(

                        responsiblePerson

                    );

                if (!parsedName.valid) {

                    responsiblePersonInput

                        .setCustomValidity(

                            "Use the format: First Name Middle Initial. Last Name, with an optional suffix (example: Juan D. La Cruz Jr.)."

                        );

                    responsiblePersonInput

                        .reportValidity();

                    responsiblePersonInput

                        .focus();

                    return;

                }

                responsiblePerson =

                    parsedName.formatted;

                responsiblePersonInput.value =

                    responsiblePerson;

                responsiblePersonInput

                    .setCustomValidity("");

            }

            const employmentStatus =

                employmentStatusInput

                    .value

                    .trim();

            const designation =

                designationInput

                    .value

                    .trim();

            const functionsActivities =

                functionsActivitiesInput

                    .value

                    .trim();

            if (

                !responsiblePerson ||

                !employmentStatus ||

                !designation ||

                !functionsActivities

            ) {

                alert(

                    "Please complete all required fields."

                );

                return;

            }

            try {

                saveAssignment.disabled =

                    true;

                saveAssignment.textContent =

                    modalMode === "edit"

                        ? "Updating..."

                        : "Saving...";

                let url =

                    "/api/assignments";

                let method =

                    "POST";

                if (

                    modalMode === "edit" &&

                    selectedAssignmentId

                ) {

                    url =

                        `/api/assignments/${encodeURIComponent(selectedAssignmentId)}`;

                    method =

                        "PUT";

                }

                const headers =

                    await getAdminAuthHeaders();

                const response =

                    await fetch(

                        url,

                        {

                            method,

                            headers,

                            body:

                                JSON.stringify({

                                    teamCode,

                                    responsiblePerson,

                                    employmentStatus,

                                    designation,

                                    functionsActivities

                                })

                        }

                    );

                const result =

                    await response.json();

                if (!response.ok) {

                    throw new Error(

                        result.error ||

                        "Unable to save assignment."

                    );

                }

                if (modalMode === "add") {

                    saveLastResponsiblePerson(

                        responsiblePerson

                    );

                }

                closeModal();

                await loadAssignments();

            } catch (error) {

                console.error(

                    "Save assignment error:",

                    error

                );

                alert(error.message);

            } finally {

                saveAssignment.disabled =

                    false;

                if (modalMode === "edit") {

                    saveAssignment.textContent =

                        "Update Assignment";

                } else {

                    saveAssignment.textContent =

                        "Save Assignment";

                }

            }

        }

    );

}

// ============================================

// DELETE ASSIGNMENT

// ============================================

async function deleteAssignment(id) {
    if (!canManageSelectedOffice()) return;

    const record =

        assignments.find(

            item =>

                String(item.id) ===

                String(id)

        );

    const name =

        record?.personnel?.full_name ||

        "this assignment";

    const confirmed =

        confirm(

            `Delete the assignment for ${name}?`

        );

    if (!confirmed) {

        return;

    }

    try {

        const headers =

            await getAdminAuthHeaders(false);

        const response =

            await fetch(

                `/api/assignments/${encodeURIComponent(id)}`,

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

                "Unable to delete assignment."

            );

        }

        await loadAssignments();

    } catch (error) {

        console.error(

            "Delete assignment error:",

            error

        );

        alert(error.message);

    }

}

// ============================================

// ACTIONS DROPDOWN

// ============================================

tableBody.addEventListener(

    "click",

    async event => {

        const removeButton = event.target.closest(".remove-personnel-action");
        if (removeButton) {
            if (!isSystemAdmin() || removeButton.disabled) return;
            const personnelId = removeButton.dataset.personnelId;
            const person = assignments.find(row => String(row.personnel?.id ?? row.personnel_id) === personnelId);
            if (!person || selectedTeamId == null) return;
            const name = person.personnel?.full_name || "this person";
            if (!confirm(`Remove ${name} from ${teamCode}? All their assignments in this section will be deleted. Other sections and the personnel record will remain unchanged.`)) return;
            removeButton.disabled = true;
            try {
                const headers = await getAdminAuthHeaders(false);
                const response = await fetch(`/api/remove-personnel?teamId=${encodeURIComponent(selectedTeamId)}&personnelId=${encodeURIComponent(personnelId)}`, { method: "DELETE", headers });
                const result = await response.json();
                if (!response.ok) throw new Error(result.error || "Unable to remove personnel.");
                await loadAssignments();
            } catch (error) {
                alert(error.message);
            } finally {
                removeButton.disabled = false;
            }
            return;
        }

        const actionButton =

            event.target.closest(

                ".action-button"

            );

        if (actionButton) {

            event.stopPropagation();

            const assignmentId =

                actionButton.dataset.id;

            const menu =

                document.querySelector(

                    `[data-menu-id="${assignmentId}"]`

                );

            if (!menu) {

                return;

            }

            const isAlreadyOpen =

                menu.classList.contains("show");

            closeAllActionMenus();

            if (!isAlreadyOpen) {

                positionActionMenu(

                    actionButton,

                    menu

                );

                menu.classList.add(

                    "show"

                );

            }

            return;

        }

        const viewButton =

            event.target.closest(

                ".view-action"

            );

        if (viewButton) {

            closeAllActionMenus();

            await openViewAssignment(

                viewButton.dataset.id

            );

            return;

        }

        const editButton =

            event.target.closest(

                ".edit-action"

            );

        if (editButton) {

            closeAllActionMenus();

            await openEditAssignment(

                editButton.dataset.id

            );

            return;

        }

        const deleteButton =

            event.target.closest(

                ".delete-action"

            );

        if (deleteButton) {

            closeAllActionMenus();

            await deleteAssignment(

                deleteButton.dataset.id

            );

        }

    }

);

// ============================================

// POSITION ACTION MENU

// ============================================

function positionActionMenu(

    actionButton,

    menu

) {

    const rect =

        actionButton.getBoundingClientRect();

    const menuWidth =

        150;

    const gap =

        6;

    let left =

        rect.right - menuWidth;

    let top =

        rect.bottom + gap;

    // Keep menu inside left edge

    if (left < 8) {

        left = 8;

    }

    // Keep menu inside right edge

    if (

        left + menuWidth >

        window.innerWidth - 8

    ) {

        left =

            window.innerWidth -

            menuWidth -

            8;

    }

    // Temporarily display to measure height

    menu.style.visibility =

        "hidden";

    menu.style.display =

        "block";

    const menuHeight =

        menu.offsetHeight;

    menu.style.display =

        "";

    menu.style.visibility =

        "";

    // If there is not enough room below,

    // automatically open above the button

    if (

        top + menuHeight >

        window.innerHeight - 8

    ) {

        top =

            rect.top -

            menuHeight -

            gap;

    }

    // Prevent menu from going above viewport

    if (top < 8) {

        top = 8;

    }

    menu.style.top =

        `${top}px`;

    menu.style.left =

        `${left}px`;

}

// ============================================

// CLOSE ACTION MENUS

// ============================================

function closeAllActionMenus() {

    document

        .querySelectorAll(

            ".actions-menu.show"

        )

        .forEach(menu => {

            menu.classList.remove(

                "show"

            );

            menu.style.top =

                "";

            menu.style.left =

                "";

        });

}

// Close dropdown when clicking elsewhere

document.addEventListener(

    "click",

    event => {

        if (

            !event.target.closest(

                ".actions-dropdown"

            )

        ) {

            closeAllActionMenus();

        }

    }

);

// Close dropdown when scrolling

window.addEventListener(

    "scroll",

    closeAllActionMenus,

    true

);

// Close dropdown when resizing

window.addEventListener(

    "resize",

    closeAllActionMenus

);

// ============================================

// ESCAPE HTML

// ============================================

function escapeHTML(value) {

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

// START PAGE

// ============================================

// Load public section records and verify management permissions in parallel.
// Editing controls remain unavailable until the server verifies the role.
document.body.classList.add("team-auth-loading");

const officePermissionsPromise = loadOfficePermissions();
const teamLoadingPromise = loadTeam();

Promise.all([officePermissionsPromise, teamLoadingPromise]).then(() => {
    if (!permissionsReady || !getPathPermissions()) return;

    ensureReorderPersonnelUI();
    applyOfficePermissions();

    if (assignmentsLoaded) {
        applyAssignmentFilters();
    }
});