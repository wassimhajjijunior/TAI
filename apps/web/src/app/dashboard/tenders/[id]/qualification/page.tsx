"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { ErrorState } from "@/components/ui/states";
import {
  getComplianceReport,
  getComplianceScore,
  runQualificationCheck,
  updateRequirementStatus,
} from "@/lib/api/compliance";
import type { ComplianceRequirement, ComplianceScore } from "@/types";

export default function QualificationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [requirements, setRequirements] = useState<ComplianceRequirement[]>([]);
  const [score, setScore] = useState<ComplianceScore | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [runningCheck, setRunningCheck] = useState(false);
  const [updating, setUpdating] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [report, newScore] = await Promise.all([getComplianceReport(id), getComplianceScore(id)]);
      setRequirements(report.requirements);
      setScore(newScore);
      const rawWarnings = report.report?.warnings;
      setWarnings(Array.isArray(rawWarnings) ? rawWarnings.map(String) : []);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load qualification");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleRunCheck = async () => {
    setRunningCheck(true);
    setActionError(null);
    try {
      await runQualificationCheck(id);
      await load();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Qualification check failed");
    } finally {
      setRunningCheck(false);
    }
  };

  const handleStatusUpdate = async (requirementId: string, status: "met" | "unmet" | "review") => {
    setUpdating(requirementId);
    setActionError(null);
    try {
      await updateRequirementStatus(id, requirementId, status);
      // The backend recomputes the score and GO / NO-GO after each override.
      await load();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to update requirement");
    } finally {
      setUpdating(null);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner size="lg" />
      </div>
    );
  }
  if (error) {
    return <ErrorState message={error} retry={() => void load()} />;
  }

  const unmetCount = requirements.filter((req) => req.status === "unmet").length;
  const toConfirmCount = requirements.filter((req) => req.status === "review").length;

  const getStatusVariant = (status: string) => {
    switch (status) {
      case "met":
        return "success";
      case "unmet":
        return "error";
      case "review":
        return "warning";
      default:
        return "default";
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-extrabold font-headline tracking-tight text-[#131B2E]">
            Compliance Qualification
          </h1>
          <p className="text-[#434655] mt-1">
            Eligibility checked against your{" "}
            <Link href="/dashboard/company/profile" className="text-[#004AC6] font-semibold hover:underline">
              company profile
            </Link>
            . Update the profile, then re-run the check.
          </p>
        </div>
        <Button variant="primary" onClick={handleRunCheck} disabled={runningCheck}>
          {runningCheck ? (
            <>
              <Spinner size="sm" className="mr-2" />
              Running Check...
            </>
          ) : (
            <>
              <svg className="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Re-run Qualification Check
            </>
          )}
        </Button>
      </div>

      {actionError && (
        <div className="p-4 bg-[#FFDAD6] text-[#BA1A1A] rounded-xl text-sm">{actionError}</div>
      )}

      {score && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4 text-center">
              <p className="text-3xl font-bold text-[#131B2E]">{score.eligibility_score != null ? `${Math.round(score.eligibility_score)}%` : "—"}</p>
              <p className="text-[10px] uppercase tracking-wider font-bold text-[#737686] mt-1">Compliance Score</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <p className="text-3xl font-bold text-[#007D55]">{score.met_requirements}</p>
              <p className="text-[10px] uppercase tracking-wider font-bold text-[#737686] mt-1">Requirements Met</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <p className="text-3xl font-bold text-[#BA1A1A]">{unmetCount}</p>
              <p className="text-[10px] uppercase tracking-wider font-bold text-[#737686] mt-1">
                Unmet · {toConfirmCount} to confirm
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <Badge variant={score.go_no_go === "go" ? "success" : score.go_no_go === "no-go" ? "error" : "warning"}>
                {score.go_no_go === "go" ? "GO" : score.go_no_go === "no-go" ? "NO-GO" : "REVIEW"}
              </Badge>
              <p className="text-[10px] uppercase tracking-wider font-bold text-[#737686] mt-1">Recommendation</p>
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <div className="p-6 border-b border-[#C3C6D7]/20">
          <h2 className="font-headline text-lg font-bold text-[#131B2E]">Requirements Checklist</h2>
        </div>
        <div className="divide-y divide-[#C3C6D7]/20">
          {requirements.length === 0 ? (
            <div className="p-6 text-center text-[#434655]">
              No requirements yet. They appear once the tender has been analysed. If the analysis
              is finished, run the check again.
            </div>
          ) : (
            requirements.map((req) => (
              <div key={req.id} className="p-4 hover:bg-[#F2F3FF] transition-colors">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge variant={getStatusVariant(req.status)}>
                        {req.status === "review" ? "to confirm" : req.status}
                      </Badge>
                      {req.mandatory && <Badge variant="error">mandatory</Badge>}
                      <span className="text-[10px] uppercase tracking-wider font-bold text-[#737686]">
                        {req.category}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-[#131B2E]">{req.requirement}</p>
                    {req.clause && <p className="text-xs text-[#737686] mt-1">Source: {req.clause}</p>}
                    {req.evidence && (
                      <p className="text-xs text-[#434655] mt-2 italic">Why: {req.evidence}</p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant={req.status === "met" ? "primary" : "secondary"}
                      size="sm"
                      onClick={() => handleStatusUpdate(req.id, "met")}
                      disabled={updating === req.id}
                    >
                      Met
                    </Button>
                    <Button
                      variant={req.status === "unmet" ? "destructive" : "ghost"}
                      size="sm"
                      onClick={() => handleStatusUpdate(req.id, "unmet")}
                      disabled={updating === req.id}
                    >
                      Unmet
                    </Button>
                    <Button
                      variant={req.status === "review" ? "secondary" : "ghost"}
                      size="sm"
                      onClick={() => handleStatusUpdate(req.id, "review")}
                      disabled={updating === req.id}
                    >
                      To confirm
                    </Button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>

      {warnings.length > 0 && (
        <Card>
          <CardContent>
            <h2 className="font-headline text-lg font-bold text-[#131B2E] mb-2">Notes</h2>
            <ul className="list-disc pl-5 space-y-1">
              {warnings.map((warning) => (
                <li key={warning} className="text-sm text-[#434655]">
                  {warning.replace(/^Missing entity: /, "")}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
