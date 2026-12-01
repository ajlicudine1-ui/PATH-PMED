import {
    supabaseAdmin
} from "../lib/supabase.js";

import {
    requireAuth
} from "../lib/requireAuth.js";


// ==========================================
// NORMALIZE SECTION IDS
// ==========================================

function normalizeTeamIds(value) {

    const values =
        Array.isArray(value)

            ? value

            : [value ?? ""];


    const teamIds =
        values
            .flatMap(item =>
                String(item).split(",")
            )
            .map(item =>
                item.trim()
            )
            .filter(Boolean);


    for (const id of teamIds) {

        if (
            !/^[1-9]\d*$/.test(id) ||
            BigInt(id) > 9223372036854775807n
        ) {

            throw new Error(
                "Invalid section ID."
            );
        }
    }


    return [...new Set(teamIds)];
}


// ==========================================
// RETRIEVE ALL RECORDS WITH PAGINATION
// ==========================================
// Prevents the Supabase default row limit
// from excluding personnel or assignments.

async function fetchAllRecords(createQuery) {

    const records = [];

    const pageSize = 500;

    let offset = 0;


    while (true) {

        const {
            data,
            error
        } = await createQuery()
            .range(
                offset,
                offset + pageSize - 1
            );


        if (error) {

            throw error;
        }


        const page =
            data || [];


        records.push(...page);


        if (page.length < pageSize) {

            break;
        }


        offset += pageSize;
    }


    return records;
}


// ==========================================
// API HANDLER
// ==========================================

export default async function handler(req, res) {

    // ==========================================
    // METHOD VALIDATION
    // ==========================================

    res.setHeader("Cache-Control", "private, no-store");

    if (req.method !== "GET") {
        res.setHeader("Allow", "GET");

        return res
            .status(405)
            .json({
                error:
                    "Method not allowed."
            });
    }


    try {

        // ==========================================
        // REQUIRE AUTHENTICATION
        // ==========================================

        const auth =
            await requireAuth(req);


        if (auth.error) {

            return res
                .status(401)
                .json({
                    error:
                        auth.error
                });
        }


        // ==========================================
        // CHECK USER ROLE
        // ==========================================

        const role =
            auth.profile?.role;

        const isSectionEditor =
            ["section_editor", "office_head"].includes(role);


        if (
            role !== "admin" &&
            !isSectionEditor
        ) {

            return res
                .status(403)
                .json({
                    error:
                        "Insufficient permissions."
                });
        }


        // ==========================================
        // GET SELECTED SECTIONS
        // ==========================================

        let selectedTeamIds;


        try {

            selectedTeamIds =
                normalizeTeamIds(
                    req.query.teamIds
                );


        } catch (error) {

            return res
                .status(400)
                .json({
                    error:
                        error.message
                });
        }


        // ==========================================
        // SECTION EDITOR RESTRICTIONS
        // ==========================================
        // Section Editors can only retrieve personnel
        // assigned to their own section.

        if (isSectionEditor) {

            if (auth.profile.team_id == null ||
                !/^[1-9]\d*$/.test(String(auth.profile.team_id))) {
                return res.status(403).json({ error: "No valid section assigned to this account." });
            }

            const assignedOffice =
                String(
                    auth.profile.team_id
                );


            if (
                selectedTeamIds.length > 0 &&

                (
                    selectedTeamIds.length !== 1 ||

                    selectedTeamIds[0] !==
                        assignedOffice
                )
            ) {

                return res
                    .status(403)
                    .json({
                        error:
                            "You can only access personnel from your assigned section."
                    });
            }


            // Automatically restrict a Section Editor
            // to their assigned office even when
            // no section filter is provided.

            selectedTeamIds = [
                assignedOffice
            ];
        }


        // ==========================================
        // PREVENT CACHED PERSONNEL RESPONSES
        // ==========================================

        // Cache-Control is set at the start of the handler.


        // ==========================================
        // ALL PMED / GENERAL
        // ==========================================
        // When no section is selected by an Admin,
        // retrieve all registered personnel.

        if (selectedTeamIds.length === 0) {

            const personnel =
                await fetchAllRecords(() =>

                    supabaseAdmin
                        .from("personnel")
                        .select(`
                            id,
                            full_name,
                            designation,
                            employment_status
                        `)
                        .order(
                            "full_name",
                            {
                                ascending: true
                            }
                        )
                        .order(
                            "id",
                            {
                                ascending: true
                            }
                        )
                );


            return res
                .status(200)
                .json(personnel);
        }


        // ==========================================
        // FILTER PERSONNEL BY SELECTED SECTIONS
        // ==========================================
        // The assignments table connects personnel
        // to their respective sections.

        const assignments =
            await fetchAllRecords(() =>

                supabaseAdmin
                    .from("assignments")
                    .select(`
                        id,
                        personnel_id,
                        team_id,
                        personnel (
                            id,
                            full_name,
                            designation,
                            employment_status
                        )
                    `)
                    .in(
                        "team_id",
                        selectedTeamIds
                    )
                    .order(
                        "id",
                        {
                            ascending: true
                        }
                    )
            );


        // ==========================================
        // REMOVE DUPLICATE PERSONNEL
        // ==========================================
        // A person may belong to multiple sections.
        // Each person must only appear once.

        const personnelMap =
            new Map();


        assignments.forEach(assignment => {

            const person =
                assignment.personnel;


            if (!person) {

                return;
            }


            const personId =
                String(person.id);


            if (!personnelMap.has(personId)) {

                personnelMap.set(
                    personId,
                    {
                        id:
                            person.id,

                        full_name:
                            person.full_name,

                        designation:
                            person.designation,

                        employment_status:
                            person.employment_status,

                        team_ids:
                            []
                    }
                );
            }


            const existingPerson =
                personnelMap.get(
                    personId
                );


            const teamId =
                String(
                    assignment.team_id
                );


            if (
                !existingPerson.team_ids.includes(
                    teamId
                )
            ) {

                existingPerson.team_ids.push(
                    teamId
                );
            }
        });


        // ==========================================
        // SORT PERSONNEL ALPHABETICALLY
        // ==========================================

        const personnel =
            Array.from(
                personnelMap.values()
            )
            .sort((first, second) =>

                String(
                    first.full_name || ""
                )
                .localeCompare(
                    String(
                        second.full_name || ""
                    ),
                    undefined,
                    {
                        sensitivity: "base"
                    }
                )
            );


        // ==========================================
        // RETURN FILTERED PERSONNEL
        // ==========================================

        return res
            .status(200)
            .json(personnel);


    } catch (error) {

        console.error(
            "Activity personnel API error:",
            error
        );


        return res
            .status(500)
            .json({
                error:
                    "Unable to retrieve activity personnel."
            });
    }
}