// ============================================
// PATH - PUBLIC VIEWER DASHBOARD
// ============================================


// ============================================
// ELEMENTS
// ============================================

const viewerTotalPermanent =
    document.getElementById(
        "totalPermanent"
    );

const viewerTotalContractual =
    document.getElementById(
        "totalContractual"
    );

const viewerTotalJobOrder =
    document.getElementById(
        "totalJobOrder"
    );

const viewerTotalTeams =
    document.getElementById(
        "totalTeams"
    );

const viewerTotalAssignments =
    document.getElementById(
        "totalAssignments"
    );

const viewerTableBody =
    document.getElementById(
        "viewerTableBody"
    );

const viewerEmploymentStatusFilter =
    document.getElementById(
        "employmentStatusFilter"
    );




// ============================================
// VIEWER CALENDAR ELEMENTS
// ============================================

const viewerCalendarGrid =
    document.getElementById(
        "viewerCalendarGrid"
    );

const viewerCalendarMonthLabel =
    document.getElementById(
        "viewerCalendarMonthLabel"
    );

const viewerPreviousMonthBtn =
    document.getElementById(
        "viewerPreviousMonthBtn"
    );

const viewerNextMonthBtn =
    document.getElementById(
        "viewerNextMonthBtn"
    );

const viewerActivityModal =
    document.getElementById(
        "viewerActivityModal"
    );

const viewerCloseActivityModal =
    document.getElementById(
        "viewerCloseActivityModal"
    );

const viewerCloseActivityButton =
    document.getElementById(
        "viewerCloseActivityButton"
    );

const viewerActivityTitle =
    document.getElementById(
        "viewerActivityTitle"
    );

const viewerActivityDate =
    document.getElementById(
        "viewerActivityDate"
    );

const viewerActivityEndDate =
    document.getElementById(
        "viewerActivityEndDate"
    );

const viewerActivitySection =
    document.getElementById(
        "viewerActivitySection"
    );

const viewerActivityDescription =
    document.getElementById(
        "viewerActivityDescription"
    );


// ============================================
// STATE
// ============================================

let viewerAssignments = [];

let viewerCalendarCurrentDate =
    new Date();

let viewerCalendarActivities =
    [];


// ============================================
// LOAD VIEWER DASHBOARD
// ============================================

async function loadViewerDashboard() {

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


        if (viewerTotalPermanent) {

            viewerTotalPermanent.textContent =
                data.totalPermanent ?? 0;
        }


        if (viewerTotalContractual) {

            viewerTotalContractual.textContent =
                data.totalContractual ?? 0;
        }


        if (viewerTotalJobOrder) {

            viewerTotalJobOrder.textContent =
                data.totalJobOrder ?? 0;
        }


        if (viewerTotalTeams) {

            viewerTotalTeams.textContent =
                data.totalTeams ?? 0;
        }


        if (viewerTotalAssignments) {

            viewerTotalAssignments.textContent =
                data.totalAssignments ?? 0;
        }


        viewerAssignments =
            Array.isArray(data.assignments)
                ? data.assignments
                : [];


        applyViewerDashboardFilter();


    } catch (error) {

        console.error(
            "Viewer dashboard error:",
            error
        );


        if (viewerTableBody) {

            viewerTableBody.innerHTML = `
                <tr>
                    <td
                        colspan="4"
                        class="empty-state"
                    >
                        ${escapeViewerHTML(
                            error.message
                        )}
                    </td>
                </tr>
            `;
        }
    }
}


// ============================================
// NORMALIZE PERSON NAME
// ============================================

function normalizeViewerDashboardName(name) {

    return String(name || "")
        .trim()
        .toLowerCase()
        .replace(/[.,]/g, "")
        .replace(/\s+/g, " ");
}


// ============================================
// GROUP ASSIGNMENTS BY PERSON
// ============================================

function groupViewerDashboardAssignments(records) {

    const groups =
        new Map();


    records.forEach(record => {

        const personnel =
            record.personnel || {};


        const fullName =
            personnel.full_name || "";


        const key =
            normalizeViewerDashboardName(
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


// ============================================
// FILTER BY EMPLOYMENT STATUS
// ============================================

function applyViewerDashboardFilter() {

    const selectedStatus =
        String(
            viewerEmploymentStatusFilter?.value || ""
        )
            .trim()
            .toLowerCase();


    const filtered =
        viewerAssignments.filter(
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


    renderViewerAssignments(
        filtered
    );
}


viewerEmploymentStatusFilter
    ?.addEventListener(
        "change",
        applyViewerDashboardFilter
    );




// ============================================
// FORMAT FUNCTIONS / ACTIVITIES FOR DISPLAY
// Preserves line breaks and blank lines,
// while removing accidental leading spaces/tabs.
// ============================================

function formatViewerDashboardActivityDisplay(value) {

    const normalized =
        String(value || "")
            .replace(/\r\n/g, "\n")
            .split("\n")
            .map(line => line.trimStart())
            .join("\n")
            .trim();


    return escapeViewerHTML(
        normalized
    )
        .replace(/\n/g, "<br>");
}


// ============================================
// RENDER ASSIGNMENTS
// ============================================

function renderViewerAssignments(records) {

    if (!viewerTableBody) {

        return;
    }


    if (!records.length) {

        viewerTableBody.innerHTML = `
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
        groupViewerDashboardAssignments(
            records
        );


    viewerTableBody.innerHTML =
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
                                            class="viewer-dashboard-grouped-person-cell"
                                        >
                                            ${escapeViewerHTML(
                                                group.fullName
                                            )}
                                        </td>
                                    `
                                    : "";


                            return `
                                <tr>

                                    ${responsiblePersonCell}

                                    <td>
                                        ${escapeViewerHTML(
                                            designation
                                        )}
                                    </td>

                                    <td>
                                        ${formatViewerDashboardActivityDisplay(
                                            record.functions_activities || ""
                                        )}
                                    </td>

                                    <td>
                                        ${escapeViewerHTML(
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
// VIEWER CALENDAR HELPERS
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
    const codes = getViewerActivitySections(activity)
        .map(section => section.code || section.name)
        .filter(Boolean);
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
        const weekdays = viewerCalendarGrid.parentElement.querySelector(".calendar-weekdays");
        (weekdays || viewerCalendarGrid).before(legend);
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
            if (viewerCalendarGrid.classList.contains("calendar-grid-loading") ||
                viewerCalendarGrid.querySelector(".calendar-error")) {
                pathRenderCalendarLegend();
            } else {
                renderViewerCalendar();
            }
            Array.from(legend.querySelectorAll("button")).find(
                item => item.dataset.sectionFilter === code
            )?.focus({ preventScroll: true });
        });
    }
    const codes = new Set([
        ...Object.keys(pathSectionColors),
        ...viewerCalendarActivities.flatMap(pathActivitySectionCodes),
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
        return `<button type="button" class="path-section-filter" data-section-filter="${escapeViewerHTML(code)}" aria-pressed="${active}" style="--filter-ink:${ink};--filter-bg:${background}">${code === "ALL" ? "" : pathSectionDot(code)}${escapeViewerHTML(label)}</button>`;
    }).join("");
}

function ensureViewerSectionColorStyles() {
    if (document.getElementById("pathViewerSectionColorStyles")) return;
    const style = document.createElement("style");
    style.id = "pathViewerSectionColorStyles";
    style.textContent = `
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
        .viewer-calendar-activity .calendar-activity-status {
            display: block;
            font-size: 10px;
            font-weight: 600;
            color: inherit;
            white-space: normal;
        }
        .calendar-activity.path-colored-activity:hover {
            filter: brightness(0.96);
        }
    `;
    document.head.appendChild(style);
}

function padViewerCalendarNumber(value) {

    return String(value)
        .padStart(2, "0");
}


function formatViewerCalendarDate(date) {

    return [
        date.getFullYear(),
        padViewerCalendarNumber(
            date.getMonth() + 1
        ),
        padViewerCalendarNumber(
            date.getDate()
        )
    ].join("-");
}



function getViewerCalendarMonthRange() {

    const year =
        viewerCalendarCurrentDate
            .getFullYear();

    const month =
        viewerCalendarCurrentDate
            .getMonth();


    return {
        start:
            formatViewerCalendarDate(
                new Date(
                    year,
                    month,
                    1
                )
            ),

        end:
            formatViewerCalendarDate(
                new Date(
                    year,
                    month + 1,
                    0
                )
            )
    };
}


// ============================================
// LOAD VIEWER CALENDAR
// ============================================

async function loadViewerCalendarActivities() {

    if (!viewerCalendarGrid) {
        return;
    }


    const {
        start,
        end
    } =
        getViewerCalendarMonthRange();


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


        viewerCalendarActivities =
            Array.isArray(result)
                ? result
                : [];


        renderViewerCalendar();


    } catch (error) {

        console.error(
            "Viewer calendar error:",
            error
        );


        viewerCalendarGrid.innerHTML = `
            <div class="calendar-error">
                ${escapeViewerHTML(
                    error.message
                )}
            </div>
        `;
    }
}


// ============================================
// RENDER VIEWER CALENDAR
// ============================================

function renderViewerCalendar() {

    if (
        !viewerCalendarGrid ||
        !viewerCalendarMonthLabel
    ) {
        return;
    }


    ensureViewerSectionColorStyles();
    pathRenderCalendarLegend();

    const year =
        viewerCalendarCurrentDate
            .getFullYear();

    const month =
        viewerCalendarCurrentDate
            .getMonth();


    viewerCalendarMonthLabel.textContent =
        viewerCalendarCurrentDate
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

    const totalDays =
        new Date(
            year,
            month + 1,
            0
        )
            .getDate();

    const leadingDays =
        firstDay.getDay();

    const today =
        formatViewerCalendarDate(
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
            formatViewerCalendarDate(
                date
            );


        const dayActivities =
            viewerCalendarActivities.filter(
                activity => {
                    const startDate =
                        activity.activity_date;

                    const endDate =
                        activity.end_date ||
                        activity.activity_date;

                    return (
                        startDate <= dateString &&
                        endDate >= dateString &&
                        pathMatchesCalendarSection(activity)
                    );
                }
            );


        const activityHTML =
            dayActivities
                .map(activity => {

                    const teamCode =
                        getViewerActivitySections(activity)
                            .map(section => section.code || section.name)
                            .filter(Boolean)
                            .join(", ") || "All";
                    const sectionCodes = getViewerActivitySections(activity)
                        .map(section => section.code || section.name)
                        .filter(Boolean);
                    const [ink, background] = pathSectionColor(sectionCodes.length === 1 ? sectionCodes[0] : "GENERAL");


                    return `
                        <button
                            type="button"
                            class="calendar-activity viewer-calendar-activity path-colored-activity"
                            style="--path-section-ink:${ink};--path-section-bg:${background}"
                            data-activity-id="${escapeViewerHTML(
                                activity.id
                            )}"
                        >
                            <span class="calendar-activity-title">
                                ${escapeViewerHTML(
                                    activity.title
                                )}
                            </span>
                            ${getViewerActivityStatus(activity) !== "Scheduled"
                                ? `<span class="calendar-activity-status">${escapeViewerHTML(getViewerActivityStatus(activity))}</span>`
                                : ""}

                            ${
                                teamCode
                                    ? `<span class="calendar-activity-team">${(sectionCodes.length ? sectionCodes : ["GENERAL"]).map(pathSectionDot).join("")}${escapeViewerHTML(teamCode)}</span>`
                                    : ""
                            }
                        </button>
                    `;
                })
                .join("");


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
                ${
                    firstActivityId
                        ? `data-activity-id="${escapeViewerHTML(firstActivityId)}"`
                        : ""
                }
                ${
                    firstActivityId
                        ? 'role="button" tabindex="0"'
                        : ""
                }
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


    viewerCalendarGrid.innerHTML =
        cells.join("");
}


// ============================================
// VIEWER CALENDAR NAVIGATION
// ============================================

viewerPreviousMonthBtn?.addEventListener(
    "click",
    async () => {

        viewerCalendarCurrentDate =
            new Date(
                viewerCalendarCurrentDate
                    .getFullYear(),
                viewerCalendarCurrentDate
                    .getMonth() - 1,
                1
            );


        await loadViewerCalendarActivities();
    }
);


viewerNextMonthBtn?.addEventListener(
    "click",
    async () => {

        viewerCalendarCurrentDate =
            new Date(
                viewerCalendarCurrentDate
                    .getFullYear(),
                viewerCalendarCurrentDate
                    .getMonth() + 1,
                1
            );


        await loadViewerCalendarActivities();
    }
);


// ============================================
// VIEW ACTIVITY DETAILS
// ============================================

// Resolve new multi-section data, with legacy single-section fallback.
function getViewerActivitySections(activity) {
    const sections = Array.isArray(activity.sections)
        ? activity.sections
        : (activity.activity_sections || []).map(item => item.teams);
    const valid = sections.filter(Boolean);
    return valid.length ? valid : (activity.teams ? [activity.teams] : []);
}

// Insert a read-only personnel field without changing index.html.
function renderViewerActivityPersonnel(activity) {
    const details = viewerActivityModal?.querySelector(".viewer-activity-details");
    if (!details) return;

    let value = details.querySelector("#viewerActivityPersonnel");
    if (!value) {
        const field = document.createElement("div");
        field.className = "viewer-activity-detail viewer-activity-detail-full";
        const label = document.createElement("span");
        label.textContent = "Assigned Personnel";
        value = document.createElement("p");
        value.id = "viewerActivityPersonnel";
        value.style.whiteSpace = "pre-wrap";
        field.append(label, value);
        const description = viewerActivityDescription?.closest(".viewer-activity-detail");
        if (description?.parentElement === details) {
            details.insertBefore(field, description);
        } else {
            details.appendChild(field);
        }
    }
    const personnel = Array.isArray(activity.personnel)
        ? activity.personnel
        : (activity.activity_personnel || []).map(item => item.personnel);
    const unique = new Map();
    personnel.filter(person => person?.full_name).forEach(person => {
        unique.set(String(person.id ?? person.full_name), person.full_name);
    });
    value.textContent = [...unique.values()].sort((a, b) => a.localeCompare(b)).join("\n")
        || "No personnel assigned.";
}

// ============================================
// READ-ONLY ACTIVITY STATUS AND SCHEDULE DETAILS
// ============================================

function getViewerActivityStatus(activity) {

    const statuses = [
        "Scheduled",
        "Rescheduled",
        "Completed",
        "Cancelled",
        "Postponed"
    ];

    return statuses.includes(activity.status)
        ? activity.status
        : "Scheduled";
}

function renderViewerActivityScheduleDetails(activity) {

    const details =
        viewerActivityModal?.querySelector(".viewer-activity-details");

    if (!details) return;

    const originalStart =
        activity.original_start_date || activity.activity_date;

    const originalEnd =
        activity.original_end_date || originalStart;

    const fields = [
        ["viewerActivityVenue", "Venue", activity.venue || "Not specified."],
        ["viewerActivityStatus", "Activity Status", getViewerActivityStatus(activity)],
        ["viewerActivityOriginalSchedule", "Original Schedule",
            originalStart
                ? (originalStart === originalEnd
                    ? originalStart
                    : `${originalStart} – ${originalEnd}`)
                : "Not available."]
    ];

    for (const [id, labelText, content] of fields) {

        let value = details.querySelector(`#${id}`);

        if (!value) {

            const field = document.createElement("div");
            field.className = "viewer-activity-detail viewer-activity-detail-full";

            const label = document.createElement("span");
            label.textContent = labelText;

            value = document.createElement("p");
            value.id = id;
            value.style.overflowWrap = "anywhere";

            field.append(label, value);

            const anchor = details.querySelector("#viewerActivityPersonnel")
                ?.closest(".viewer-activity-detail") ||
                viewerActivityDescription?.closest(".viewer-activity-detail");

            if (anchor?.parentElement === details) {
                details.insertBefore(field, anchor);
            } else {
                details.appendChild(field);
            }
        }

        value.textContent = content;
    }
}


function openViewerActivityModal(activity) {

    if (!activity) {
        return;
    }


    viewerActivityTitle.textContent =
        activity.title ||
        "Activity";

    viewerActivityDate.textContent =
        activity.activity_date ||
        "-";


    viewerActivityEndDate.textContent =
        activity.end_date ||
        activity.activity_date ||
        "-";


    viewerActivitySection.textContent =
        getViewerActivitySections(activity)
            .map(section => [section.code, section.name].filter(Boolean).join(" - "))
            .filter(Boolean)
            .join(", ") || "All PMED / General";

    renderViewerActivityPersonnel(activity);
    renderViewerActivityScheduleDetails(activity);


    viewerActivityDescription.textContent =
        activity.description ||
        "No description provided.";


    viewerActivityModal?.classList.add(
        "show"
    );

    document.body.style.overflow =
        "hidden";
}


function closeViewerActivityModalWindow() {

    viewerActivityModal?.classList.remove(
        "show"
    );

    document.body.style.overflow =
        "";
}


viewerCalendarGrid?.addEventListener(
    "click",
    event => {

        const activityTarget =
            event.target.closest(
                "[data-activity-id]"
            );


        if (!activityTarget) {
            return;
        }


        event.preventDefault();
        event.stopPropagation();


        const activity =
            viewerCalendarActivities.find(
                item =>
                    String(item.id) ===
                    String(
                        activityTarget.dataset
                            .activityId
                    )
            );


        openViewerActivityModal(
            activity
        );
    }
);


// Keyboard support for date cells that contain activities.
viewerCalendarGrid?.addEventListener(
    "keydown",
    event => {

        if (
            event.key !== "Enter" &&
            event.key !== " "
        ) {
            return;
        }


        const activityTarget =
            event.target.closest(
                "[data-activity-id]"
            );


        if (!activityTarget) {
            return;
        }


        event.preventDefault();


        const activity =
            viewerCalendarActivities.find(
                item =>
                    String(item.id) ===
                    String(
                        activityTarget.dataset
                            .activityId
                    )
            );


        openViewerActivityModal(
            activity
        );
    }
);


viewerCloseActivityModal?.addEventListener(
    "click",
    closeViewerActivityModalWindow
);


viewerCloseActivityButton?.addEventListener(
    "click",
    closeViewerActivityModalWindow
);


viewerActivityModal?.addEventListener(
    "click",
    event => {

        if (
            event.target ===
            viewerActivityModal
        ) {

            closeViewerActivityModalWindow();
        }
    }
);


// ============================================
// ESCAPE HTML
// ============================================

function escapeViewerHTML(value) {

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

loadViewerDashboard();

loadViewerCalendarActivities();



// ============================================
// CLOSE VIEWER ACTIVITY MODAL WITH ESCAPE
// ============================================

document.addEventListener(
    "keydown",
    event => {

        if (
            event.key === "Escape" &&
            viewerActivityModal?.classList.contains(
                "show"
            )
        ) {

            closeViewerActivityModalWindow();
        }
    }
);
    