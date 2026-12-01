
/* ============================================
   P.A.T.H. - CALENDAR FOCUS MODE
============================================ */

(function () {

    function initializeCalendarFocusMode() {

        const calendarContainer =
            document.querySelector(
                ".viewer-calendar-card"
            );

        if (!calendarContainer) {
            return;
        }

        const calendarHeader =
            calendarContainer.querySelector(
                ".calendar-card-header"
            );

        if (!calendarHeader) {
            return;
        }

        // Prevent duplicate initialization.
        if (
            document.getElementById(
                "calendarFocusBtn"
            )
        ) {
            return;
        }

        calendarContainer.id =
            "calendarFocusContainer";


        /* ====================================
           ICONS
        ==================================== */

        const expandIcon = `
            <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
            >
                <path d="M8 3H5a2 2 0 0 0-2 2v3"/>
                <path d="M16 3h3a2 2 0 0 1 2 2v3"/>
                <path d="M21 16v3a2 2 0 0 1-2 2h-3"/>
                <path d="M3 16v3a2 2 0 0 0 2 2h3"/>
            </svg>
        `;

        const minimizeIcon = `
            <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
            >
                <path d="M8 3v3a2 2 0 0 1-2 2H3"/>
                <path d="M16 3v3a2 2 0 0 0 2 2h3"/>
                <path d="M21 16h-3a2 2 0 0 0-2 2v3"/>
                <path d="M3 16h3a2 2 0 0 1 2 2v3"/>
            </svg>
        `;


        /* ====================================
           CREATE FOCUS MODE BUTTON
        ==================================== */

        const focusButton =
            document.createElement("button");

        focusButton.type = "button";

        focusButton.id = "calendarFocusBtn";

        focusButton.className =
            "calendar-focus-button";

        focusButton.setAttribute(
            "aria-pressed",
            "false"
        );

        focusButton.setAttribute(
            "aria-controls",
            "calendarFocusContainer"
        );

        focusButton.title =
            "Expand calendar";

        focusButton.innerHTML = `
            ${expandIcon}
            <span>Focus Mode</span>
        `;

        calendarHeader.appendChild(
            focusButton
        );


        /* ====================================
           STATE
        ==================================== */

        let isFocused = false;

        let previousScrollX = 0;
        let previousScrollY = 0;

        const placeholder =
            document.createComment(
                "Original calendar position"
            );


        /* ====================================
           ENTER FOCUS MODE
        ==================================== */

        function enterFocusMode() {

            if (isFocused) {
                return;
            }

            previousScrollX = window.scrollX;
            previousScrollY = window.scrollY;

            // Save the original calendar position.
            calendarContainer.before(
                placeholder
            );

            // Move the existing calendar outside
            // the dashboard layout.
            document.body.appendChild(
                calendarContainer
            );

            calendarContainer.classList.add(
                "calendar-focused"
            );

            document.body.classList.add(
                "calendar-focus-active"
            );

            focusButton.innerHTML = `
                ${minimizeIcon}
                <span>Exit Focus Mode</span>
            `;

            focusButton.setAttribute(
                "aria-pressed",
                "true"
            );

            focusButton.title =
                "Exit Focus Mode (Esc)";

            isFocused = true;

            calendarContainer.scrollTop = 0;
            calendarContainer.scrollLeft = 0;

            focusButton.focus({
                preventScroll: true
            });
        }


        /* ====================================
           EXIT FOCUS MODE
        ==================================== */

        function exitFocusMode() {

            if (!isFocused) {
                return;
            }

            calendarContainer.classList.remove(
                "calendar-focused"
            );

            document.body.classList.remove(
                "calendar-focus-active"
            );

            // Restore the original calendar.
            placeholder.replaceWith(
                calendarContainer
            );

            focusButton.innerHTML = `
                ${expandIcon}
                <span>Focus Mode</span>
            `;

            focusButton.setAttribute(
                "aria-pressed",
                "false"
            );

            focusButton.title =
                "Expand calendar";

            isFocused = false;

            focusButton.focus({
                preventScroll: true
            });

            window.scrollTo(
                previousScrollX,
                previousScrollY
            );
        }


        /* ====================================
           TOGGLE FOCUS MODE
        ==================================== */

        focusButton.addEventListener(
            "click",
            function () {

                if (isFocused) {
                    exitFocusMode();
                } else {
                    enterFocusMode();
                }

            }
        );


        /* ====================================
           ESCAPE KEY SUPPORT
        ==================================== */

        document.addEventListener(
            "keydown",
            function (event) {

                if (
                    event.key !== "Escape" ||
                    !isFocused
                ) {
                    return;
                }

                const activityModal =
                    document.getElementById(
                        "viewerActivityModal"
                    );

                // Let viewer.js close the activity
                // modal before exiting Focus Mode.
                if (
                    activityModal?.classList
                        .contains("show")
                ) {
                    return;
                }

                event.preventDefault();

                exitFocusMode();

            },
            true
        );

        console.log(
            "Calendar Focus Mode initialized."
        );
    }


    /* ========================================
       INITIALIZE
    ======================================== */

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initializeCalendarFocusMode
        );

    } else {

        initializeCalendarFocusMode();

    }

})();
