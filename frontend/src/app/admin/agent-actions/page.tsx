"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { clearAuthSession, getValidToken, setRedirectPath } from "@/lib/auth";
import { AgentApiError, isAction, isActionList, PendingAction, readAgentResponse } from "@/lib/agent-response";
import Alert from "@/components/ui/Alert";
import Button, { ButtonLink } from "@/components/ui/Button";
import PageHeader from "@/components/ui/PageHeader";
import { DataState } from "@/components/ui/States";
import { useFeedback } from "@/lib/use-feedback";
import { useConfirm } from "@/components/ui/ConfirmProvider";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

// Admin access is checked once by app/admin/layout.tsx.
export default function AgentActionsPage() {
  return <PendingActions />;
}

function PendingActions() {
  const router = useRouter();
  const [actions, setActions] = useState<PendingAction[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyIds, setBusyIds] = useState<string[]>([]);
  const locks = useRef(new Set<string>());
  // A failed load replaces the list; a failed approve/reject is shown as a toast.
  const [loadError, setLoadError] = useState<string | null>(null);
  const [result, setResult] = useState<PendingAction | null>(null);
  const feedback = useFeedback();
  const confirm = useConfirm();

  const describeError = useCallback((caught: unknown) => {
    if (caught instanceof AgentApiError && caught.status === 401) {
      clearAuthSession(); setRedirectPath("/admin/agent-actions"); router.replace("/login");
    }
    return caught instanceof AgentApiError ? caught.message : "Unable to connect to the server. Please try again.";
  }, [router]);

  const tokenForRequest = useCallback(() => {
    const token = getValidToken();
    if (!token) throw new AgentApiError("Your session has expired. Please log in again.", 401);
    if (!API_URL) throw new AgentApiError("The API URL is not configured.", 503);
    return token;
  }, []);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setLoadError(null);
    try {
      const token = tokenForRequest();
      const response = await fetch(`${API_URL}/api/agent-actions/pending`, { headers: { Authorization: `Bearer ${token}` }, signal });
      const pending = await readAgentResponse(response, isActionList);
      if (!signal?.aborted) setActions(pending);
    } catch (caught) { if (!signal?.aborted) setLoadError(describeError(caught)); }
    finally { if (!signal?.aborted) setLoading(false); }
  }, [describeError, tokenForRequest]);

  useEffect(() => {
    const controller = new AbortController();
    // Start the initial authenticated fetch; later state updates follow the network response.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  // Rejecting cannot be undone, so it asks first. Approving publishes a recipe that can still be edited or deleted.
  async function confirmReject(action: PendingAction) {
    const confirmed = await confirm({
      title: `Reject “${action.payload.name}”?`,
      message: "The proposed recipe will not be published, and this proposal cannot be approved later.",
      confirmLabel: "Reject proposal",
      tone: "danger"
    });

    if (confirmed) {
      await decide(action.actionId, "reject");
    }
  }

  async function decide(id: string, decision: "approve" | "reject") {
    if (locks.current.has(id)) return;
    locks.current.add(id);
    setBusyIds(Array.from(locks.current)); setResult(null);
    try {
      const token = tokenForRequest();
      const response = await fetch(`${API_URL}/api/agent-actions/${encodeURIComponent(id)}/${decision}`, {
        method: "POST", headers: { Authorization: `Bearer ${token}` }
      });
      const outcome = await readAgentResponse(response, isAction);
      if (outcome.status !== (decision === "approve" ? "Executed" : "Rejected")) {
        throw new AgentApiError("The action did not complete successfully. Refresh the pending list.", 409);
      }
      setResult(outcome);
      setActions(previous => previous.filter(action => action.actionId !== id));
      await load();
    } catch (caught) {
      feedback.fail(new Error(describeError(caught)), "The proposal could not be processed.");
      // A conflict or failed execution can already have transitioned the action.
      if (caught instanceof AgentApiError && caught.status !== 401 && caught.status !== 403) await load();
    } finally { locks.current.delete(id); setBusyIds(Array.from(locks.current)); }
  }

  return <section className="page-section">
    <PageHeader
      eyebrow="Admin"
      title="Pending agent proposals"
      description="Recipes the assistant proposed. Approve to publish them, or reject them."
      actions={<div className="flex gap-2">
        <ButtonLink href="/assistant" variant="secondary">Assistant</ButtonLink>
        <Button variant="secondary" disabled={busyIds.length > 0} isLoading={loading} loadingText="Refreshing..." onClick={() => void load()}>Refresh</Button>
      </div>}
    />
    {result && <Alert tone={result.status === "Executed" ? "success" : "info"} title={result.status === "Executed" ? "Approved and published" : "Proposal rejected"} onDismiss={() => setResult(null)}>
      {result.status === "Executed" ? <>{result.recipeId && <><p>The new recipe has ID {result.recipeId}.</p><ButtonLink href={`/recipes/${result.recipeId}`} variant="secondary" size="sm" className="mt-3">View recipe</ButtonLink></>}</> : <p>No recipe was published.</p>}
    </Alert>}
    <DataState
      variant="inline"
      isLoading={loading && actions.length === 0}
      error={loadError}
      onRetry={() => void load()}
      isEmpty={actions.length === 0}
      loadingLabel="Loading proposals..."
      errorTitle="Proposals could not be loaded"
      emptyTitle="No pending proposals"
      emptyDescription="Recipes the assistant proposes will wait here for your review."
    >
    <div className="space-y-5">
    {actions.map(action => <article key={action.actionId} className="app-card space-y-5 p-5">
      <div><p className="text-sm text-slate-600 break-words">{action.actionType} · {action.actionId.slice(0, 8)} · {action.status}</p><h2 className="mt-2 text-xl font-bold break-words">{action.payload.name}</h2><p className="mt-1 text-sm text-slate-600">{new Date(action.createdAt).toLocaleString()}</p></div>
      {action.payload.description && <p className="whitespace-pre-wrap break-words">{action.payload.description}</p>}
      <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">{[
        ["Category", action.payload.category], ["Servings", action.payload.servings],
        ["Preparation", `${action.payload.preparationTimeMinutes} min`], ["Cooking", `${action.payload.cookingTimeMinutes} min`]
      ].map(([label, value]) => <div key={label}><dt className="text-slate-600">{label}</dt><dd className="font-semibold break-words">{value}</dd></div>)}</dl>
      <div className="grid gap-5 sm:grid-cols-2">
        <div><h3 className="font-semibold">Ingredients</h3><ul className="mt-2 space-y-2 text-sm">{action.payload.ingredients.map((item, i) => <li key={i} className="break-words">{item.ingredient}: {item.quantity} {item.unit}</li>)}</ul></div>
        <div><h3 className="font-semibold">Tools</h3><ul className="mt-2 space-y-2 text-sm">{action.payload.tools?.map((tool, i) => <li key={i} className="break-words">{tool}</li>)}</ul>{!action.payload.tools?.length && <p className="mt-2 text-sm text-slate-600">No tools specified.</p>}</div>
      </div>
      <div><h3 className="font-semibold">Steps</h3><ol className="mt-2 space-y-2 text-sm">{[...action.payload.steps].sort((a, b) => a.stepNumber - b.stepNumber).map((step, i) => <li key={i} className="whitespace-pre-wrap break-words">{step.stepNumber}. {step.instruction}</li>)}</ol></div>
      <div className="flex flex-wrap gap-3">
        <Button isLoading={busyIds.includes(action.actionId)} loadingText="Processing..." disabled={loading} onClick={() => void decide(action.actionId, "approve")}>Approve</Button>
        <Button variant="danger" disabled={busyIds.includes(action.actionId) || loading} onClick={() => void confirmReject(action)}>Reject</Button>
      </div>
    </article>)}
    </div>
    </DataState>
  </section>;
}
