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

const lifecycle = [
  "assignment",
  "occupancy",
  "securing",
  "inspection",
  "valuation",
  "preservation",
  "repairs",
  "pre_marketing",
  "listed",
  "offer_review",
  "under_contract",
  "closing",
  "disposed",
];

function stageRank(stage?: string | null) {
  const index = lifecycle.indexOf(
    stage || "assignment"
  );

  return index < 0 ? 0 : index;
}

function numberOrNull(value: unknown) {
  if (
    value === null ||
    value === undefined ||
    String(value).trim() === ""
  ) {
    return null;
  }

  const number = Number(
    String(value).replace(/[$,]/g, "")
  );

  return Number.isFinite(number)
    ? number
    : null;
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

export async function POST(
  request: Request,
  context: {
    params: Promise<{ id: string }>;
  }
) {
  try {
    // ---------------------------------------------------------
    // 1. AUTHENTICATION AND AUTHORIZATION
    // ---------------------------------------------------------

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

    // ---------------------------------------------------------
    // 2. VALIDATE REQUEST
    // ---------------------------------------------------------

    let body;

    try {
      body = await request.json();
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
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return jsonResponse(
        {
          success: false,
          error: "Invalid securing information.",
        },
        400
      );
    }

    const booleanFields = [
      "propertySecured",
      "rekeyCompleted",
      "lockboxInstalled",
      "doorsSecured",
      "windowsSecured",
      "garageSecured",
      "outbuildingsSecured",
      "winterizationRequired",
      "winterizationCompleted",
      "damageObserved",
      "emergencyCondition",
    ];

    for (const field of booleanFields) {
      if (
        body[field] !== undefined &&
        typeof body[field] !== "boolean"
      ) {
        return jsonResponse(
          {
            success: false,
            error: `Invalid value for ${field}.`,
          },
          400
        );
      }
    }

    const serviceCost =
      numberOrNull(body.serviceCost);

    if (
      body.serviceCost !== null &&
      body.serviceCost !== undefined &&
      String(body.serviceCost).trim() !== "" &&
      (
        serviceCost === null ||
        serviceCost < 0
      )
    ) {
      return jsonResponse(
        {
          success: false,
          error: "Service cost must be a valid non-negative amount.",
        },
        400
      );
    }

    const supabase = getSupabase();
    const now = new Date().toISOString();

    // ---------------------------------------------------------
    // 3. LOAD CURRENT ASSET
    // ---------------------------------------------------------

    const {
      data: asset,
      error: assetError,
    } = await supabase
      .from("reo_assets")
      .select(`
        id,
        property_address,
        workflow_stage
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

    // ---------------------------------------------------------
    // 4. SAVE PERMANENT SECURING RECORD
    // ---------------------------------------------------------

    const {
      data: securing,
      error: securingError,
    } = await supabase
      .from("reo_securing_records")
      .insert({
        asset_id: assetId,

        property_secured:
          Boolean(body.propertySecured),

        rekey_completed:
          Boolean(body.rekeyCompleted),

        lockbox_installed:
          Boolean(body.lockboxInstalled),

        lockbox_code:
          body.lockboxCode || null,

        key_location:
          body.keyLocation || null,

        doors_secured:
          Boolean(body.doorsSecured),

        windows_secured:
          Boolean(body.windowsSecured),

        garage_secured:
          Boolean(body.garageSecured),

        outbuildings_secured:
          Boolean(body.outbuildingsSecured),

        winterization_required:
          Boolean(body.winterizationRequired),

        winterization_completed:
          Boolean(body.winterizationCompleted),

        vendor_name:
          body.vendorName || null,

        service_date:
          body.serviceDate || null,

        service_cost: serviceCost,

        damage_observed:
          Boolean(body.damageObserved),

        emergency_condition:
          Boolean(body.emergencyCondition),

        securing_notes:
          body.securingNotes || null,

        updated_at: now,
      })
      .select("id")
      .single();

    if (securingError || !securing) {
      throw (
        securingError ||
        new Error("Securing record was not created.")
      );
    }

    // ---------------------------------------------------------
    // 5. DETERMINE LIFECYCLE
    // ---------------------------------------------------------

    const currentStage =
      asset.workflow_stage || "assignment";

    const newStage =
      stageRank(currentStage) <
      stageRank("securing")
        ? "securing"
        : currentStage;

    // ---------------------------------------------------------
    // 6. UPDATE MASTER ASSET
    // ---------------------------------------------------------

    const {
      error: updateAssetError,
    } = await supabase
      .from("reo_assets")
      .update({
        property_secured:
          body.propertySecured
            ? "Yes"
            : "No",

        rekey_required:
          Boolean(body.rekeyCompleted)
            ? "No"
            : "Yes",

        lockbox_code:
          body.lockboxCode || null,

        key_location:
          body.keyLocation || null,

        workflow_stage: newStage,

        updated_at: now,
      })
      .eq("id", assetId);

    if (updateAssetError) {
      throw updateAssetError;
    }

    // ---------------------------------------------------------
    // 7. COMPLETE SECURING TASK
    // ---------------------------------------------------------

    const {
      data: securingTasks,
      error: taskLookupError,
    } = await supabase
      .from("reo_asset_tasks")
      .select("id")
      .eq("asset_id", assetId)
      .eq("task_type", "secure_property")
      .eq("status", "open");

    if (taskLookupError) {
      throw taskLookupError;
    }

    if (
      securingTasks &&
      securingTasks.length > 0
    ) {
      const taskIds =
        securingTasks.map(
          (task) => task.id
        );

      const {
        error: taskUpdateError,
      } = await supabase
        .from("reo_asset_tasks")
        .update({
          status: "completed",
          completed_at: now,
          updated_at: now,
        })
        .in("id", taskIds)
        .eq("status", "open");

      if (taskUpdateError) {
        throw taskUpdateError;
      }
    }

    // ---------------------------------------------------------
    // 8. ACTIVITY HISTORY
    // ---------------------------------------------------------

    const {
      error: activityError,
    } = await supabase
      .from("reo_asset_activity")
      .insert({
        asset_id: assetId,

        activity_type:
          "property_securing_completed",

        title:
          "Property Securing Completed",

        description:
          body.propertySecured
            ? "Property securing and access-control work was completed."
            : "Securing review was completed; property was not marked fully secured.",

        old_stage: currentStage,
        new_stage: newStage,

        client_visible: true,
      });

    if (activityError) {
      throw activityError;
    }

    // ---------------------------------------------------------
    // 9. EMERGENCY FOLLOW-UP
    // ---------------------------------------------------------

    if (body.emergencyCondition) {
      const {
        error: emergencyTaskError,
      } = await supabase
        .from("reo_asset_tasks")
        .insert({
          asset_id: assetId,

          task_type:
            "securing_emergency",

          title:
            "Address Securing Emergency Condition",

          description:
            "An emergency condition was identified during securing. Authorized personnel should review the internal securing record.",

          workflow_stage: newStage,

          priority: "high",
          status: "open",

          due_at: now,

          client_visible: true,
          is_sla_task: true,
        });

      if (emergencyTaskError) {
        throw emergencyTaskError;
      }
    }

    // ---------------------------------------------------------
    // 10. SUCCESS RESPONSE
    // ---------------------------------------------------------

    return jsonResponse({
      success: true,
      securingId: securing.id,
      workflowStage: newStage,
    });
  } catch (error) {
    const authResponse =
      authorizationErrorResponse(error);

    if (authResponse) {
      return authResponse;
    }

    console.error(
      "CAROLINA REO SECURING ERROR:",
      error
    );

    return jsonResponse(
      {
        success: false,
        error: "Unable to save securing record.",
      },
      500
    );
  }
}
