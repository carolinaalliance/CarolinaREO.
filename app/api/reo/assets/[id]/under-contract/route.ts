import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

import {
  requireAdministrator,
  authorizationErrorResponse,
} from "../../../../../../lib/auth/permissions";

export const dynamic = "force-dynamic";

function getSupabase() {
  const supabaseUrl =
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL;

  const serviceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY;

  if (!supabaseUrl || !serviceKey) {
    throw new Error(
      "Supabase server environment variables are missing."
    );
  }

  return createClient(supabaseUrl, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

function jsonResponse(
  body: Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
    },
  });
}

function numberOrNull(value: unknown) {
  if (
    value === null ||
    value === undefined ||
    String(value).trim() === ""
  ) {
    return null;
  }

  if (
    typeof value !== "number" &&
    typeof value !== "string"
  ) {
    throw new Error("Invalid financial value.");
  }

  const text = String(value)
    .trim()
    .replace(/[$,]/g, "");

  if (!/^\d+(\.\d{1,2})?$/.test(text)) {
    throw new Error("Invalid financial value.");
  }

  const parsed = Number(text);

  if (
    !Number.isFinite(parsed) ||
    parsed < 0 ||
    parsed > Number.MAX_SAFE_INTEGER / 100
  ) {
    throw new Error("Invalid financial value.");
  }

  return parsed;
}

function dateOrNull(value: unknown) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return null;
  }

  if (typeof value !== "string") {
    throw new Error("Invalid date.");
  }

  const text = value.trim();

  if (!text) return null;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    throw new Error("Invalid date format.");
  }

  const date = new Date(`${text}T00:00:00Z`);

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== text
  ) {
    throw new Error("Invalid calendar date.");
  }

  return text;
}

function textOrNull(value: unknown) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return null;
  }

  if (typeof value !== "string") {
    throw new Error("Invalid text value.");
  }

  return value.trim() || null;
}

// --------------------------------------------------
// CONTRACT FIELD DEFINITIONS
// --------------------------------------------------

const booleanFields = {
  earnestMoneyReceived: "earnest_money_received",
  executedContractReceived: "executed_contract_received",
  inspectionComplete: "inspection_complete",
  repairRequestReceived: "repair_request_received",
  repairAgreementComplete: "repair_agreement_complete",
  appraisalOrdered: "appraisal_ordered",
  appraisalComplete: "appraisal_complete",
  financingApproved: "financing_approved",
  clearToClose: "clear_to_close",
  titleOrdered: "title_ordered",
  titleClear: "title_clear",
  addendaReceived: "addenda_received",
  closingPackageReady: "closing_package_ready",
  financingIssue: "financing_issue",
  appraisalIssue: "appraisal_issue",
  titleIssue: "title_issue",
  buyerDefaultRisk: "buyer_default_risk",
  legalReviewNeeded: "legal_review_needed",
};

const moneyFields = {
  acceptedPrice: "accepted_price",
  earnestMoneyAmount: "earnest_money_amount",
  appraisedValue: "appraised_value",
};

const dateFields = {
  contractDate: "contract_date",
  closingDate: "closing_date",
  earnestMoneyDueDate: "earnest_money_due_date",
  earnestMoneyReceivedDate: "earnest_money_received_date",
  dueDiligenceDeadline: "due_diligence_deadline",
  inspectionDeadline: "inspection_deadline",
  financingDeadline: "financing_deadline",
  appraisalDeadline: "appraisal_deadline",
  titleDeadline: "title_deadline",
};

const textFields = {
  buyerName: "buyer_name",
  buyerAgentName: "buyer_agent_name",
  financingType: "financing_type",
  lenderName: "lender_name",
  earnestMoneyHolder: "earnest_money_holder",
  attorneyName: "attorney_name",
  titleCompany: "title_company",
  contractNotes: "contract_notes",
};

function hasField(
  body: Record<string, unknown>,
  field: string
) {
  return Object.prototype.hasOwnProperty.call(
    body,
    field
  );
}

export async function POST(
  request: Request,
  context: {
    params: Promise<{ id: string }>;
  }
) {
  try {
    // --------------------------------------------------
    // 1. AUTHENTICATION AND AUTHORIZATION
    // --------------------------------------------------

    await requireAdministrator();

    const { id: assetId } =
      await context.params;

    if (
      !assetId ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        assetId
      )
    ) {
      return jsonResponse(
        {
          success: false,
          error: "A valid asset ID is required.",
        },
        400
      );
    }

    // --------------------------------------------------
    // 2. VALIDATE REQUEST BODY
    // --------------------------------------------------

    let rawBody: unknown;

    try {
      rawBody = await request.json();
    } catch {
      return jsonResponse(
        {
          success: false,
          error: "Invalid request body.",
        },
        400
      );
    }

    if (
      !rawBody ||
      typeof rawBody !== "object" ||
      Array.isArray(rawBody)
    ) {
      return jsonResponse(
        {
          success: false,
          error: "Invalid contract information.",
        },
        400
      );
    }

    const body =
      rawBody as Record<string, unknown>;

    const contractUpdates:
      Record<string, unknown> = {};

    // Validate boolean fields.

    for (const [input, column] of Object.entries(
      booleanFields
    )) {
      if (!hasField(body, input)) continue;

      if (typeof body[input] !== "boolean") {
        return jsonResponse(
          {
            success: false,
            error: `Invalid value for ${input}.`,
          },
          400
        );
      }

      contractUpdates[column] = body[input];
    }

    // Validate financial fields.

    for (const [input, column] of Object.entries(
      moneyFields
    )) {
      if (!hasField(body, input)) continue;

      try {
        contractUpdates[column] =
          numberOrNull(body[input]);
      } catch {
        return jsonResponse(
          {
            success: false,
            error: `Invalid financial value for ${input}.`,
          },
          400
        );
      }
    }

    // Validate dates.

    for (const [input, column] of Object.entries(
      dateFields
    )) {
      if (!hasField(body, input)) continue;

      try {
        contractUpdates[column] =
          dateOrNull(body[input]);
      } catch {
        return jsonResponse(
          {
            success: false,
            error: `Invalid date for ${input}.`,
          },
          400
        );
      }
    }

    // Validate text fields.

    for (const [input, column] of Object.entries(
      textFields
    )) {
      if (!hasField(body, input)) continue;

      try {
        contractUpdates[column] =
          textOrNull(body[input]);
      } catch {
        return jsonResponse(
          {
            success: false,
            error: `Invalid text value for ${input}.`,
          },
          400
        );
      }
    }

    const supabase = getSupabase();
    const now = new Date().toISOString();

    // --------------------------------------------------
    // 3. CONFIRM ASSET EXISTS
    // --------------------------------------------------

    const {
      data: asset,
      error: assetError,
    } = await supabase
      .from("reo_assets")
      .select(`
        id,
        workflow_stage,
        property_address,
        accepted_offer
      `)
      .eq("id", assetId)
      .maybeSingle();

    if (assetError) {
      throw assetError;
    }

    if (!asset) {
      return jsonResponse(
        {
          success: false,
          error: "Asset could not be found.",
        },
        404
      );
    }

    // --------------------------------------------------
    // 4. PROTECT ASSET LIFECYCLE
    // --------------------------------------------------

    if (asset.workflow_stage === "disposed") {
      return jsonResponse(
        {
          success: false,
          error:
            "Disposed assets cannot be modified through the Under Contract workspace.",
        },
        409
      );
    }

    if (
      !["under_contract", "closing"].includes(
        asset.workflow_stage || ""
      )
    ) {
      return jsonResponse(
        {
          success: false,
          error:
            "The asset must be Under Contract or in Closing before this workspace can be updated.",
        },
        409
      );
    }

    if (
      Object.keys(contractUpdates).length === 0
    ) {
      return jsonResponse(
        {
          success: false,
          error:
            "No valid contract information was submitted.",
        },
        400
      );
    }

    // --------------------------------------------------
    // 5. LOAD EXISTING CONTRACT RECORD
    // Preserve fields omitted from the request.
    // --------------------------------------------------

    const {
      data: existingContract,
      error: existingContractError,
    } = await supabase
      .from("reo_contract_records")
      .select("*")
      .eq("asset_id", assetId)
      .maybeSingle();

    if (existingContractError) {
      throw existingContractError;
    }

    const effectiveContract:
      Record<string, unknown> = {
        ...(existingContract || {}),
        ...contractUpdates,
      };

    // --------------------------------------------------
    // 6. CLOSING READINESS
    // --------------------------------------------------

    const readinessItems = [
      effectiveContract.earnest_money_received === true,
      effectiveContract.executed_contract_received === true,
      effectiveContract.inspection_complete === true,
      effectiveContract.appraisal_complete === true,
      effectiveContract.financing_approved === true,
      effectiveContract.title_clear === true,
      effectiveContract.clear_to_close === true,
      effectiveContract.closing_package_ready === true,
    ];

    const readinessCount =
      readinessItems.filter(Boolean).length;

    const closingReadiness = Math.round(
      (readinessCount / readinessItems.length) *
        100
    );

    // --------------------------------------------------
    // 7. CRITICAL EXCEPTIONS
    // --------------------------------------------------

    const hasCriticalException =
      effectiveContract.financing_issue === true ||
      effectiveContract.appraisal_issue === true ||
      effectiveContract.title_issue === true ||
      effectiveContract.buyer_default_risk === true ||
      effectiveContract.legal_review_needed === true;

    const eligibleForClosing =
      closingReadiness === 100 &&
      !hasCriticalException;

    const wasApprovedForClosing =
      existingContract?.approved_for_closing === true;

    const movedToClosing =
      eligibleForClosing &&
      asset.workflow_stage === "under_contract";

    const newlyApprovedForClosing =
      eligibleForClosing &&
      !wasApprovedForClosing;

    // --------------------------------------------------
    // 8. SAVE CONTRACT WORKSPACE
    // --------------------------------------------------

    const contractPayload:
      Record<string, unknown> = {};

    for (const column of Object.values(
      booleanFields
    )) {
      contractPayload[column] =
        effectiveContract[column] === true;
    }

    for (const column of [
      ...Object.values(moneyFields),
      ...Object.values(dateFields),
      ...Object.values(textFields),
    ]) {
      contractPayload[column] =
        effectiveContract[column] ?? null;
    }

    const {
      data: contractRecord,
      error: contractError,
    } = await supabase
      .from("reo_contract_records")
      .upsert(
        {
          ...contractPayload,

          asset_id: assetId,

          closing_readiness:
            closingReadiness,

          approved_for_closing:
            eligibleForClosing,

          approved_for_closing_at:
            eligibleForClosing
              ? existingContract?.approved_for_closing_at ||
                now
              : null,

          updated_at: now,
        },
        {
          onConflict: "asset_id",
        }
      )
      .select("*")
      .single();

    if (contractError || !contractRecord) {
      throw (
        contractError ||
        new Error(
          "Contract record was not saved."
        )
      );
    }

    // --------------------------------------------------
    // 9. UPDATE MASTER ASSET
    // --------------------------------------------------

    const assetUpdates:
      Record<string, unknown> = {
        updated_at: now,
      };

    if (
      hasField(contractUpdates, "accepted_price")
    ) {
      assetUpdates.accepted_offer =
        contractUpdates.accepted_price;
    }

    if (
      hasField(contractUpdates, "title_company")
    ) {
      assetUpdates.title_company =
        contractUpdates.title_company;
    }

    if (
      hasField(contractUpdates, "attorney_name")
    ) {
      assetUpdates.attorney =
        contractUpdates.attorney_name;
    }

    if (movedToClosing) {
      assetUpdates.workflow_stage = "closing";
    }

    const {
      data: updatedAsset,
      error: assetUpdateError,
    } = await supabase
      .from("reo_assets")
      .update(assetUpdates)
      .eq("id", assetId)
      .eq(
        "workflow_stage",
        asset.workflow_stage
      )
      .select("id")
      .maybeSingle();

    if (assetUpdateError) {
      throw assetUpdateError;
    }

    if (!updatedAsset) {
      return jsonResponse(
        {
          success: false,
          error:
            "The asset changed during this request. Review the contract workspace before retrying.",
        },
        409
      );
    }

    // --------------------------------------------------
    // 10. TASK COMPLETION HELPER
    // --------------------------------------------------

    async function completeTask(
      taskType: string
    ) {
      const { error } = await supabase
        .from("reo_asset_tasks")
        .update({
          status: "completed",
          completed_at: now,
          updated_at: now,
        })
        .eq("asset_id", assetId)
        .eq("task_type", taskType)
        .eq("status", "open");

      if (error) {
        throw error;
      }
    }

    // --------------------------------------------------
    // 11. EXECUTED CONTRACT
    // --------------------------------------------------

    if (
      effectiveContract.executed_contract_received ===
      true
    ) {
      await completeTask("contract_review");
    }

    // --------------------------------------------------
    // 12. EARNEST MONEY
    // --------------------------------------------------

    if (
      effectiveContract.earnest_money_received ===
      true
    ) {
      await completeTask(
        "earnest_money_confirmation"
      );
    }

    // --------------------------------------------------
    // 13. MARKETING REPORT
    // --------------------------------------------------

    await completeTask("marketing_report");

    // --------------------------------------------------
    // 14. CLOSING PREPARATION
    // --------------------------------------------------

    if (eligibleForClosing) {
      await completeTask(
        "closing_preparation"
      );

      const {
        data: existingClosingTask,
        error: existingClosingTaskError,
      } = await supabase
        .from("reo_asset_tasks")
        .select("id")
        .eq("asset_id", assetId)
        .eq("task_type", "complete_closing")
        .eq("status", "open")
        .limit(1);

      if (existingClosingTaskError) {
        throw existingClosingTaskError;
      }

      if (!existingClosingTask?.length) {
        const closingDate =
          effectiveContract.closing_date;

        const dueAt =
          typeof closingDate === "string" &&
          closingDate
            ? new Date(
                `${closingDate}T12:00:00`
              ).toISOString()
            : new Date(
                Date.now() +
                  24 * 60 * 60 * 1000
              ).toISOString();

        const {
          error: createClosingTaskError,
        } = await supabase
          .from("reo_asset_tasks")
          .insert({
            asset_id: assetId,

            task_type: "complete_closing",

            title:
              "Complete Property Closing",

            description:
              "Complete final closing, funding, deed, accounting, and disposition requirements.",

            workflow_stage: "closing",

            priority: "high",
            status: "open",

            due_at: dueAt,

            client_visible: true,
            is_sla_task: true,
          });

        if (createClosingTaskError) {
          throw createClosingTaskError;
        }
      }
    }

    // --------------------------------------------------
    // 15. CLOSING APPROVAL ACTIVITY
    // Avoid repeated activity on ordinary saves.
    // --------------------------------------------------

    if (
      newlyApprovedForClosing ||
      movedToClosing
    ) {
      const { error: activityError } =
        await supabase
          .from("reo_asset_activity")
          .insert({
            asset_id: assetId,

            activity_type:
              "approved_for_closing",

            title:
              "Asset Approved for Closing",

            description:
              "All required contract milestones were completed and the asset was approved for Closing.",

            old_stage:
              asset.workflow_stage,

            new_stage: "closing",

            client_visible: true,
          });

      if (activityError) {
        throw activityError;
      }
    }

    // --------------------------------------------------
    // 16. CLOSING APPROVAL WITHDRAWN
    // Do not automatically move the asset backward.
    // --------------------------------------------------

    if (
      wasApprovedForClosing &&
      !eligibleForClosing
    ) {
      const { error: activityError } =
        await supabase
          .from("reo_asset_activity")
          .insert({
            asset_id: assetId,

            activity_type:
              "closing_approval_withdrawn",

            title:
              "Closing Approval Withdrawn",

            description:
              "Contract readiness changed or a critical exception was identified. Closing approval requires review.",

            old_stage:
              asset.workflow_stage,

            new_stage:
              asset.workflow_stage,

            client_visible: false,
          });

      if (activityError) {
        throw activityError;
      }
    }

    // --------------------------------------------------
    // 17. SUCCESS RESPONSE
    // --------------------------------------------------

    return jsonResponse({
      success: true,

      contract: contractRecord,

      closingReadiness,

      movedToClosing,

      eligibleForClosing,

      hasCriticalException,
    });
  } catch (error) {
    const authResponse =
      authorizationErrorResponse(error);

    if (authResponse) {
      return authResponse;
    }

    console.error(
      "CAROLINA REO UNDER CONTRACT ERROR:",
      error
    );

    return jsonResponse(
      {
        success: false,
        error:
          "Unable to save Under Contract workspace.",
      },
      500
    );
  }
}
