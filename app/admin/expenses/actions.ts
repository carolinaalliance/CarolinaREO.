"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@supabase/supabase-js";

import {
  requireAdministrator,
} from "../../../lib/auth/permissions";

// =====================================================
// CAROLINA REO
// SECURE FINANCIAL MANAGEMENT ACTIONS
// =====================================================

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

  return createClient(
    supabaseUrl,
    serviceKey,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    }
  );
}

// =====================================================
// INPUT VALIDATION
// =====================================================

function textValue(
  formData: FormData,
  field: string,
  maxLength = 10000
): string | null {
  const raw = formData.get(field);

  if (raw === null) {
    return null;
  }

  if (typeof raw !== "string") {
    throw new Error(
      `Invalid value for ${field}.`
    );
  }

  const value = raw.trim();

  if (value.length > maxLength) {
    throw new Error(
      `${field} exceeds the permitted length.`
    );
  }

  return value || null;
}

function requiredText(
  formData: FormData,
  field: string,
  maxLength = 10000
): string {
  const value = textValue(
    formData,
    field,
    maxLength
  );

  if (!value) {
    throw new Error(
      `${field} is required.`
    );
  }

  return value;
}

function validateUuid(
  value: string,
  field: string
): string {
  const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  if (!uuidPattern.test(value)) {
    throw new Error(
      `Invalid ${field}.`
    );
  }

  return value;
}

function uuidValue(
  formData: FormData,
  field: string,
  required = false
): string | null {
  const value = textValue(
    formData,
    field,
    36
  );

  if (!value) {
    if (required) {
      throw new Error(
        `${field} is required.`
      );
    }

    return null;
  }

  return validateUuid(
    value,
    field
  );
}

function moneyValue(
  formData: FormData,
  field: string,
  required = false
): number | null {
  const raw = textValue(
    formData,
    field,
    40
  );

  if (!raw) {
    if (required) {
      throw new Error(
        `${field} is required.`
      );
    }

    return null;
  }

  const currencyPattern =
    /^\$?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/;

  if (!currencyPattern.test(raw)) {
    throw new Error(
      `Invalid currency amount for ${field}.`
    );
  }

  const value = Number(
    raw.replace(/[$,]/g, "")
  );

  if (
    !Number.isFinite(value) ||
    value < 0 ||
    value > 9999999999.99
  ) {
    throw new Error(
      `Invalid financial amount for ${field}.`
    );
  }

  return value;
}

function dateValue(
  formData: FormData,
  field: string,
  required = false
): string | null {
  const value = textValue(
    formData,
    field,
    10
  );

  if (!value) {
    if (required) {
      throw new Error(
        `${field} is required.`
      );
    }

    return null;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error(
      `Invalid date for ${field}.`
    );
  }

  const date = new Date(
    `${value}T00:00:00.000Z`
  );

  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new Error(
      `Invalid calendar date for ${field}.`
    );
  }

  return value;
}

function statusValue(
  formData: FormData,
  field: string,
  allowed: readonly string[],
  fallback?: string
): string {
  const value =
    textValue(formData, field, 50) ||
    fallback;

  if (
    !value ||
    !allowed.includes(value)
  ) {
    throw new Error(
      `Invalid status for ${field}.`
    );
  }

  return value;
}

// =====================================================
// ORDINARY EXPENSE DATA
// =====================================================

function expensePayload(
  formData: FormData
) {
  return {
    work_order_id: uuidValue(
      formData,
      "work_order_id"
    ),

    vendor_id: uuidValue(
      formData,
      "vendor_id"
    ),

    expense_category: requiredText(
      formData,
      "expense_category",
      150
    ),

    description: textValue(
      formData,
      "description"
    ),

    invoice_number: textValue(
      formData,
      "invoice_number",
      250
    ),

    invoice_amount: moneyValue(
      formData,
      "invoice_amount"
    ),

    invoice_date: dateValue(
      formData,
      "invoice_date"
    ),

    approval_status: statusValue(
      formData,
      "approval_status",
      [
        "submitted",
        "approved",
        "rejected",
        "voided",
      ],
      "submitted"
    ),

    approved_amount: moneyValue(
      formData,
      "approved_amount"
    ),

    approved_date: dateValue(
      formData,
      "approved_date"
    ),

    payment_status: statusValue(
      formData,
      "payment_status",
      [
        "unpaid",
        "scheduled",
        "paid",
        "voided",
      ],
      "unpaid"
    ),

    paid_amount: moneyValue(
      formData,
      "paid_amount"
    ),

    paid_date: dateValue(
      formData,
      "paid_date"
    ),

    payment_reference: textValue(
      formData,
      "payment_reference",
      250
    ),

    internal_notes: textValue(
      formData,
      "internal_notes"
    ),
  };
}

// =====================================================
// PREVENT DIRECT REIMBURSEMENT EDITING
// =====================================================

function rejectReimbursementFields(
  formData: FormData
) {
  const protectedFields = [
    "reimbursement_status",
    "reimbursed_amount",
    "reimbursed_date",
    "reimbursement_eligible",
    "reimbursement_eligible_amount",
    "reimbursement_ready_at",
    "reimbursement_submitted_at",
    "reimbursement_approved_at",
    "reimbursement_reference",
    "reimbursement_due_date",
    "reimbursement_notes",
    "reimbursement_denial_reason",
    "reconciled_at",
    "reconciled_by",
    "reconciliation_notes",
  ];

  for (const field of protectedFields) {
    if (formData.has(field)) {
      throw new Error(
        "Reimbursement information must be managed through the dedicated reimbursement workflow."
      );
    }
  }
}

// =====================================================
// SAFE DATABASE ERROR HANDLING
// =====================================================

function financialError(
  error: {
    code?: string;
    message?: string;
  }
): never {
  console.error(
    "Carolina REO financial operation failed:",
    error.code || "UNKNOWN"
  );

  // Explicit business-rule exceptions generated
  // by the protected database functions.
  if (
    error.code === "P0001" &&
    error.message
  ) {
    throw new Error(error.message);
  }

  if (error.code === "23505") {
    throw new Error(
      "A duplicate financial record already exists."
    );
  }

  if (error.code === "23514") {
    throw new Error(
      "The financial information violates an accounting rule."
    );
  }

  throw new Error(
    "Unable to complete the financial operation."
  );
}

function refreshFinancialPages(
  expenseId: string,
  assetId?: string
) {
  revalidatePath("/admin");

  revalidatePath(
    `/admin/expenses/${expenseId}`
  );

  revalidatePath(
    `/admin/expenses/${expenseId}/edit`
  );

  if (assetId) {
    revalidatePath(
      `/admin/assets/${assetId}`
    );
  }
}

// =====================================================
// CREATE EXPENSE
// =====================================================

export async function createExpense(
  formData: FormData
) {
  const administrator =
    await requireAdministrator();

  rejectReimbursementFields(
    formData
  );

  const assetId = uuidValue(
    formData,
    "asset_id",
    true
  );

  const supabase = getSupabase();

  const payload = {
    ...expensePayload(formData),
    asset_id: assetId,
  };

  const { data, error } =
    await supabase.rpc(
      "reo_save_expense_secure",
      {
        p_expense_id: null,
        p_actor_id: administrator.id,
        p_data: payload,
        p_expected_updated_at: null,
      }
    );

  if (error) {
    financialError(error);
  }

  if (
    !data?.success ||
    !data?.expense_id ||
    !data?.asset_id
  ) {
    throw new Error(
      "Expense creation could not be confirmed."
    );
  }

  refreshFinancialPages(
    data.expense_id,
    data.asset_id
  );

  redirect(
    `/admin/assets/${data.asset_id}?tab=expenses`
  );
}

// =====================================================
// UPDATE EXPENSE
// =====================================================

export async function updateExpense(
  expenseId: string,
  formData: FormData
) {
  const administrator =
    await requireAdministrator();

  validateUuid(
    expenseId,
    "expense ID"
  );

  rejectReimbursementFields(
    formData
  );

  const expectedUpdatedAt =
    requiredText(
      formData,
      "expected_updated_at",
      100
    );

  if (
    !Number.isFinite(
      Date.parse(expectedUpdatedAt)
    )
  ) {
    throw new Error(
      "Invalid expense version. Refresh the page."
    );
  }

  const supabase = getSupabase();

  const { data, error } =
    await supabase.rpc(
      "reo_save_expense_secure",
      {
        p_expense_id: expenseId,
        p_actor_id: administrator.id,
        p_data: expensePayload(formData),
        p_expected_updated_at:
          expectedUpdatedAt,
      }
    );

  if (error) {
    financialError(error);
  }

  if (!data?.success) {
    throw new Error(
      "Expense update could not be confirmed."
    );
  }

  refreshFinancialPages(
    expenseId,
    data.asset_id
  );

  redirect(
    `/admin/expenses/${expenseId}`
  );
}

// =====================================================
// REIMBURSEMENT STATUS TRANSITIONS
// =====================================================

export async function transitionReimbursement(
  expenseId: string,
  formData: FormData
) {
  const administrator =
    await requireAdministrator();

  validateUuid(
    expenseId,
    "expense ID"
  );

  const newStatus = statusValue(
    formData,
    "new_status",
    [
      "ready",
      "submitted",
      "approved",
      "denied",
      "disputed",
      "not_reimbursable",
      "reconciled",
    ]
  );

  const eligibleAmount =
    moneyValue(
      formData,
      "eligible_amount"
    );

  const reference = textValue(
    formData,
    "reference",
    250
  );

  const dueDate = dateValue(
    formData,
    "due_date"
  );

  const notes = textValue(
    formData,
    "notes"
  );

  if (
    newStatus === "ready" &&
    eligibleAmount !== null &&
    eligibleAmount <= 0
  ) {
    throw new Error(
      "Eligible reimbursement amount must be positive."
    );
  }

  if (
    newStatus === "submitted" &&
    !reference
  ) {
    throw new Error(
      "A reimbursement reference is required."
    );
  }

  if (
    [
      "denied",
      "disputed",
      "not_reimbursable",
    ].includes(newStatus) &&
    !notes
  ) {
    throw new Error(
      "An explanation is required."
    );
  }

  const supabase = getSupabase();

  const { data, error } =
    await supabase.rpc(
      "reo_transition_reimbursement",
      {
        p_expense_id: expenseId,
        p_new_status: newStatus,
        p_actor_id: administrator.id,
        p_eligible_amount:
          eligibleAmount,
        p_reference: reference,
        p_due_date: dueDate,
        p_notes: notes,
      }
    );

  if (error) {
    financialError(error);
  }

  if (!data?.success) {
    throw new Error(
      "Reimbursement transition could not be confirmed."
    );
  }

  refreshFinancialPages(
    expenseId
  );

  redirect(
    `/admin/expenses/${expenseId}`
  );
}

// =====================================================
// RECORD CLIENT REIMBURSEMENT RECEIPT
// =====================================================

export async function recordReimbursement(
  expenseId: string,
  formData: FormData
) {
  const administrator =
    await requireAdministrator();

  validateUuid(
    expenseId,
    "expense ID"
  );

  const amount = moneyValue(
    formData,
    "amount",
    true
  );

  if (
    amount === null ||
    amount <= 0
  ) {
    throw new Error(
      "Reimbursement amount must be positive."
    );
  }

  const receivedDate = dateValue(
    formData,
    "received_date",
    true
  );

  const paymentReference =
    requiredText(
      formData,
      "payment_reference",
      250
    );

  const paymentMethod =
    textValue(
      formData,
      "payment_method",
      100
    );

  const clientReference =
    textValue(
      formData,
      "client_reference",
      250
    );

  const notes = textValue(
    formData,
    "notes"
  );

  const supabase = getSupabase();

  const { data, error } =
    await supabase.rpc(
      "reo_record_reimbursement",
      {
        p_expense_id: expenseId,
        p_amount: amount,
        p_received_date: receivedDate,
        p_payment_reference:
          paymentReference,
        p_actor_id: administrator.id,
        p_payment_method:
          paymentMethod,
        p_client_reference:
          clientReference,
        p_notes: notes,
      }
    );

  if (error) {
    financialError(error);
  }

  if (!data?.success) {
    throw new Error(
      "Reimbursement receipt could not be confirmed."
    );
  }

  refreshFinancialPages(
    expenseId
  );

  redirect(
    `/admin/expenses/${expenseId}`
  );
}
