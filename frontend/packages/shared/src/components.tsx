import React from "react";
import { formatVnd } from "./apiClient";
import type {
  OrderLineSnapshotResponse,
  OrderStatus,
  ProblemDetail,
} from "./types";

/* CMP-01: Button */
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "danger";
  loading?: boolean;
}

export function Button({
  variant = "primary",
  loading = false,
  disabled,
  children,
  className = "",
  ...rest
}: ButtonProps) {
  const variantClass =
    variant === "primary"
      ? "fc-btn-primary"
      : variant === "danger"
        ? "fc-btn-danger"
        : "fc-btn-secondary";
  return (
    <button
      type="button"
      disabled={disabled || loading}
      className={`fc-btn ${variantClass} ${className}`.trim()}
      {...rest}
    >
      {loading ? "Processing…" : children}
    </button>
  );
}

/* CMP-02: FormField */
export interface FormFieldProps {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}

export function FormField({ id, label, error, hint, children }: FormFieldProps) {
  const errorId = `${id}-error`;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2xs)" }}>
      <label
        htmlFor={id}
        style={{
          fontSize: "var(--text-sm)",
          fontWeight: 500,
          color: "var(--color-ink)",
        }}
      >
        {label}
      </label>
      {children}
      {hint && !error && (
        <span style={{ fontSize: "var(--text-xs)", color: "var(--color-muted)" }}>{hint}</span>
      )}
      {error && (
        <span
          id={errorId}
          role="alert"
          style={{ fontSize: "var(--text-xs)", color: "var(--color-danger-ink)", fontWeight: 500 }}
        >
          {error}
        </span>
      )}
    </div>
  );
}

/* CMP-03: ProblemAlertBanner (RFC 9457 application/problem+json) */
export function ProblemAlertBanner({
  problem,
  onDismiss,
}: {
  problem: ProblemDetail | null;
  onDismiss?: () => void;
}) {
  if (!problem) {
    return null;
  }
  const fieldErrors = problem.errors ? Object.entries(problem.errors) : [];
  return (
    <div
      role="alert"
      data-testid="problem-alert-banner"
      style={{
        padding: "var(--space-md)",
        borderRadius: "var(--radius-card)",
        border: "var(--rule-hair) solid var(--color-danger-ink)",
        backgroundColor: "var(--color-danger-bg)",
        color: "var(--color-danger-ink)",
        display: "flex",
        flexDirection: "column",
        gap: "var(--space-xs)",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <strong style={{ fontSize: "var(--text-base)" }}>
          {problem.title} ({problem.status})
        </strong>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            style={{
              background: "transparent",
              border: "none",
              color: "var(--color-danger-ink)",
              cursor: "pointer",
              fontSize: "var(--text-sm)",
              fontWeight: 500,
            }}
          >
            Dismiss
          </button>
        )}
      </div>
      <p style={{ margin: 0, fontSize: "var(--text-sm)" }}>{problem.detail}</p>
      {fieldErrors.length > 0 && (
        <ul style={{ margin: 0, paddingLeft: "var(--space-lg)", fontSize: "var(--text-xs)" }}>
          {fieldErrors.map(([field, msg]) => (
            <li key={field}>
              <strong>{field}:</strong> {msg}
            </li>
          ))}
        </ul>
      )}
      <div
        style={{
          display: "flex",
          gap: "var(--space-md)",
          fontSize: "var(--text-xs)",
          opacity: 0.85,
        }}
      >
        {problem.errorCode && <span>Code: {problem.errorCode}</span>}
        {problem.requestId && <span>Reference ID: {problem.requestId}</span>}
      </div>
    </div>
  );
}

/* CMP-08: OrderSnapshotReceiptTable (REQ-005, REQ-006) */
export function OrderSnapshotReceiptTable({
  orderNumber,
  processingBranchName,
  fulfilmentType,
  lines,
  itemsSubtotal,
  deliveryFee,
  totalAmount,
}: {
  orderNumber: string;
  processingBranchName: string;
  fulfilmentType: "DELIVERY" | "PICKUP";
  lines: OrderLineSnapshotResponse[];
  itemsSubtotal: string;
  deliveryFee: string;
  totalAmount: string;
}) {
  return (
    <div
      data-testid="order-snapshot-receipt"
      style={{
        border: "var(--rule-hair) solid var(--color-rule-2)",
        borderRadius: "var(--radius-card)",
        backgroundColor: "var(--color-surface-elevated)",
        padding: "var(--space-lg)",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "var(--space-sm)",
          paddingBottom: "var(--space-md)",
          borderBottom: "var(--rule-hair) solid var(--color-rule)",
        }}
      >
        <div>
          <h3 style={{ fontSize: "var(--text-xl)" }}>Order {orderNumber}</h3>
          <p style={{ margin: "4px 0 0 0", fontSize: "var(--text-xs)", color: "var(--color-muted)" }}>
            Historical product & price snapshot preserved at order time (REQ-006)
          </p>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: "var(--text-sm)", fontWeight: 500, color: "var(--color-ink)" }}>
            Processing branch: {processingBranchName}
          </div>
          <div style={{ fontSize: "var(--text-xs)", color: "var(--color-muted)" }}>
            Fulfilment: {fulfilmentType === "DELIVERY" ? "Home delivery" : "In-store pickup"}
          </div>
        </div>
      </div>

      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          marginTop: "var(--space-md)",
          fontSize: "var(--text-sm)",
        }}
      >
        <thead>
          <tr
            style={{
              borderBottom: "var(--rule-hair) solid var(--color-rule-2)",
              color: "var(--color-muted)",
              textAlign: "left",
            }}
          >
            <th style={{ padding: "8px 4px", fontWeight: 500 }}>Product snapshot</th>
            <th style={{ padding: "8px 4px", fontWeight: 500 }}>SKU snapshot</th>
            <th style={{ padding: "8px 4px", fontWeight: 500, textAlign: "right" }}>Unit price</th>
            <th style={{ padding: "8px 4px", fontWeight: 500, textAlign: "right" }}>Qty</th>
            <th style={{ padding: "8px 4px", fontWeight: 500, textAlign: "right" }}>Line total</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {lines.map((line) => (
            <tr
              key={line.productId}
              style={{ borderBottom: "var(--rule-hair) solid var(--color-rule)" }}
            >
              <td style={{ padding: "10px 4px", color: "var(--color-ink)", fontWeight: 500 }}>
                {line.productNameSnapshot}
              </td>
              <td style={{ padding: "10px 4px", color: "var(--color-muted)" }}>
                {line.skuSnapshot}
              </td>
              <td style={{ padding: "10px 4px", textAlign: "right" }}>
                {formatVnd(line.unitPriceSnapshot)}
              </td>
              <td style={{ padding: "10px 4px", textAlign: "right" }}>{line.quantity}</td>
              <td style={{ padding: "10px 4px", textAlign: "right", fontWeight: 500 }}>
                {formatVnd(line.lineTotalSnapshot)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div
        className="tabular-nums"
        style={{
          marginTop: "var(--space-md)",
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-end",
          gap: "4px",
          fontSize: "var(--text-sm)",
        }}
      >
        <div>Items subtotal: {formatVnd(itemsSubtotal)}</div>
        <div>Delivery fee: {formatVnd(deliveryFee)}</div>
        <div
          style={{
            fontSize: "var(--text-lg)",
            fontWeight: 600,
            color: "var(--color-ink)",
            marginTop: "4px",
          }}
        >
          Total snapshot: {formatVnd(totalAmount)}
        </div>
      </div>
    </div>
  );
}

/* CMP-09: OrderStatusTimeline */
const DELIVERY_STEPS: OrderStatus[] = [
  "PENDING_PAYMENT",
  "CONFIRMED",
  "PREPARING",
  "READY_FOR_DELIVERY",
  "OUT_FOR_DELIVERY",
  "COMPLETED",
];

const PICKUP_STEPS: OrderStatus[] = [
  "PENDING_PAYMENT",
  "CONFIRMED",
  "PREPARING",
  "READY_FOR_PICKUP",
  "COMPLETED",
];

export function OrderStatusTimeline({
  status,
  fulfilmentType,
}: {
  status: OrderStatus;
  fulfilmentType: "DELIVERY" | "PICKUP";
}) {
  if (status === "CANCELLED") {
    return (
      <div
        style={{
          padding: "var(--space-sm) var(--space-md)",
          borderRadius: "var(--radius-card)",
          backgroundColor: "var(--color-danger-bg)",
          color: "var(--color-danger-ink)",
          fontSize: "var(--text-sm)",
          fontWeight: 500,
        }}
      >
        Order status: Cancelled (reserved branch stock released)
      </div>
    );
  }
  const steps = fulfilmentType === "DELIVERY" ? DELIVERY_STEPS : PICKUP_STEPS;
  const activeIdx = steps.indexOf(status);

  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: "var(--space-xs)",
        padding: "var(--space-sm) 0",
      }}
    >
      {steps.map((step, idx) => {
        const done = idx <= activeIdx;
        return (
          <span
            key={step}
            style={{
              padding: "4px 12px",
              borderRadius: "var(--radius-pill)",
              fontSize: "var(--text-xs)",
              fontWeight: 500,
              border: "var(--rule-hair) solid var(--color-rule-2)",
              backgroundColor: done ? "var(--tint-moss)" : "transparent",
              color: done ? "var(--color-ink)" : "var(--color-muted)",
            }}
          >
            {idx + 1}. {step.replace(/_/g, " ")}
          </span>
        );
      })}
    </div>
  );
}

/* CMP-15: StateFeedbackBlock */
export function StateFeedbackBlock({
  state,
  title,
  message,
  actionLabel,
  onAction,
}: {
  state: "loading" | "empty" | "error" | "forbidden";
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const isDanger = state === "error" || state === "forbidden";
  return (
    <div
      data-testid={`state-feedback-${state}`}
      style={{
        padding: "var(--space-xl)",
        borderRadius: "var(--radius-card)",
        border: `var(--rule-hair) solid ${isDanger ? "var(--color-danger-ink)" : "var(--color-rule-2)"}`,
        backgroundColor: isDanger ? "var(--color-danger-bg)" : "var(--color-paper-2)",
        color: isDanger ? "var(--color-danger-ink)" : "var(--color-ink)",
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        gap: "var(--space-sm)",
      }}
    >
      <h3 style={{ fontSize: "var(--text-xl)", color: "inherit" }}>{title}</h3>
      <p style={{ margin: 0, fontSize: "var(--text-sm)" }}>{message}</p>
      {actionLabel && onAction && (
        <Button variant={isDanger ? "danger" : "secondary"} onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
