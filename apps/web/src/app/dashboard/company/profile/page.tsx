"use client";

import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { ErrorState } from "@/components/ui/states";
import { getCompanyProfile, updateCompanyProfile } from "@/lib/api/company";
import type { CompanyProfile } from "@/types";

type FieldKey = keyof CompanyProfile;

interface Field {
  key: FieldKey;
  label: string;
  placeholder: string;
  type?: string;
  multiline?: boolean;
  required?: boolean;
  hint?: string;
}

const IDENTITY_FIELDS: Field[] = [
  { key: "name", label: "Company name", placeholder: "Acme Engineering SARL", required: true },
  {
    key: "description",
    label: "Description",
    placeholder: "What your company does, its strengths and typical clients...",
    multiline: true,
    hint: "Used when drafting responses.",
  },
  { key: "website", label: "Website", placeholder: "https://www.example.com", type: "url" },
  { key: "contact_email", label: "Contact email", placeholder: "contact@example.com", type: "email" },
  { key: "contact_phone", label: "Contact phone", placeholder: "+216 71 000 000", type: "tel" },
  { key: "address", label: "Address", placeholder: "Street, city, country" },
];

const QUALIFICATION_FIELDS: Field[] = [
  {
    key: "certifications",
    label: "Certifications",
    placeholder: "ISO 9001, ISO 27001",
    hint: "Comma-separated list.",
  },
  { key: "experience", label: "Years of experience", placeholder: "12" },
  { key: "annual_revenue", label: "Annual revenue", placeholder: "150M MAD", hint: "Include the unit, e.g. 2.5M EUR." },
  { key: "team_size", label: "Technical team size", placeholder: "25" },
  { key: "sectors", label: "Activity sectors", placeholder: "IT services, telecom infrastructure" },
  {
    key: "references",
    label: "Key references",
    placeholder: "Similar projects you delivered: client, year, scope, amount...",
    multiline: true,
  },
];

const textareaClass =
  "w-full rounded-xl border border-transparent bg-[#F2F3FF] px-4 py-3 text-sm text-[#131B2E] placeholder:text-[#737686] focus:outline-none focus:ring-2 focus:ring-[#004AC6] resize-none";

export default function CompanyProfilePage() {
  const [formData, setFormData] = useState<Partial<CompanyProfile>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      setFormData(await getCompanyProfile());
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load profile");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setSuccess(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccess(false);
    setSaveError(null);
    try {
      setFormData(await updateCompanyProfile(formData));
      setSuccess(true);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Failed to save profile");
    } finally {
      setSaving(false);
    }
  };

  const renderField = (field: Field) => (
    <div key={field.key} className={`space-y-2 ${field.multiline ? "md:col-span-2" : ""}`}>
      <Label htmlFor={field.key}>
        {field.label}
        {field.required ? " *" : ""}
      </Label>
      {field.multiline ? (
        <textarea
          id={field.key}
          name={field.key}
          value={formData[field.key] ?? ""}
          onChange={handleChange}
          placeholder={field.placeholder}
          className={textareaClass}
          rows={4}
        />
      ) : (
        <Input
          id={field.key}
          name={field.key}
          type={field.type ?? "text"}
          value={formData[field.key] ?? ""}
          onChange={handleChange}
          placeholder={field.placeholder}
          required={field.required}
        />
      )}
      {field.hint && <p className="text-xs text-[#737686]">{field.hint}</p>}
    </div>
  );

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner size="lg" />
      </div>
    );
  }
  if (loadError) {
    return <ErrorState message={loadError} retry={() => void load()} />;
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-3xl font-extrabold font-headline tracking-tight text-[#131B2E]">Company Profile</h1>
        <p className="text-[#434655] mt-1">
          Every tender is qualified against this profile, so keep it accurate.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardContent className="p-6">
            <h2 className="font-headline text-lg font-bold text-[#131B2E] mb-4">Identity</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{IDENTITY_FIELDS.map(renderField)}</div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <h2 className="font-headline text-lg font-bold text-[#131B2E]">Qualification data</h2>
            <p className="text-sm text-[#434655] mb-4">
              Used to decide whether you meet a tender&apos;s eligibility criteria. After changing it, open a
              tender&apos;s Qualification tab and re-run the check.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{QUALIFICATION_FIELDS.map(renderField)}</div>
          </CardContent>
        </Card>

        {saveError && <div className="p-4 bg-[#FFDAD6] text-[#BA1A1A] rounded-xl text-sm">{saveError}</div>}
        {success && <div className="p-4 bg-[#007D55]/10 text-[#007D55] rounded-xl text-sm">Profile saved.</div>}

        <div className="flex justify-end">
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? (
              <>
                <Spinner size="sm" className="mr-2" />
                Saving...
              </>
            ) : (
              "Save profile"
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
