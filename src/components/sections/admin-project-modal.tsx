"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  X,
  Upload,
  Globe,
  Image as ImageIcon,
  Link as LinkIcon,
  Loader2,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Copy,
  Layers,
  Eye,
  FileText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { type ClientProject } from "@/lib/data";
import { uploadProjectImage, slugify, saveCustomProject } from "@/lib/projects-service";

interface AdminProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (project: ClientProject) => void;
  projectToEdit?: ClientProject | null;
}

export function AdminProjectModal({
  isOpen,
  onClose,
  onSuccess,
  projectToEdit,
}: AdminProjectModalProps) {
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [category, setCategory] = useState("Portfolio");
  const [cardDescription, setCardDescription] = useState("");
  const [insideDescription, setInsideDescription] = useState("");

  // Front Image states
  const [frontImageMode, setFrontImageMode] = useState<"upload" | "url">("upload");
  const [frontImageUrl, setFrontImageUrl] = useState("");
  const [frontImageFile, setFrontImageFile] = useState<File | null>(null);
  const [frontImagePreview, setFrontImagePreview] = useState("");

  // Inside Image states
  const [sameAsFront, setSameAsFront] = useState(false);
  const [insideImageMode, setInsideImageMode] = useState<"upload" | "url">("upload");
  const [insideImageUrl, setInsideImageUrl] = useState("");
  const [insideImageFile, setInsideImageFile] = useState<File | null>(null);
  const [insideImagePreview, setInsideImagePreview] = useState("");

  // Status states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // File input refs
  const frontFileInputRef = useRef<HTMLInputElement>(null);
  const insideFileInputRef = useRef<HTMLInputElement>(null);

  // Pre-fill fields when modal opens or editing
  useEffect(() => {
    queueMicrotask(() => {
      if (projectToEdit) {
        setTitle(projectToEdit.websiteName || projectToEdit.title);
        setSlug(projectToEdit.id);
        setWebsiteUrl(projectToEdit.websiteUrl || "");
        setCategory(projectToEdit.category || projectToEdit.title || "Portfolio");
        setCardDescription(projectToEdit.description || "");
        setInsideDescription(projectToEdit.websiteDescription || projectToEdit.description || "");

        setFrontImageUrl(projectToEdit.image || "");
        setFrontImagePreview(projectToEdit.image || "");
        setFrontImageMode(projectToEdit.image?.startsWith("http") ? "url" : "upload");

        const inside = projectToEdit.insideImage || projectToEdit.image || "";
        setInsideImageUrl(inside);
        setInsideImagePreview(inside);
        setSameAsFront(projectToEdit.insideImage === projectToEdit.image);
      } else {
        // Reset defaults
        setTitle("");
        setSlug("");
        setWebsiteUrl("");
        setCategory("Portfolio");
        setCardDescription("");
        setInsideDescription("");
        setFrontImageUrl("");
        setFrontImageFile(null);
        setFrontImagePreview("");
        setSameAsFront(false);
        setInsideImageUrl("");
        setInsideImageFile(null);
        setInsideImagePreview("");
      }
      setErrorMessage(null);
    });
  }, [projectToEdit, isOpen]);

  // Auto-slug when title changes (if not editing an existing project with fixed slug)
  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!projectToEdit) {
      setSlug(slugify(val));
    }
  };

  // Sync front image to inside if sameAsFront is checked
  useEffect(() => {
    if (sameAsFront) {
      queueMicrotask(() => {
        setInsideImagePreview(frontImagePreview);
        setInsideImageUrl(frontImageUrl);
        setInsideImageFile(frontImageFile);
      });
    }
  }, [sameAsFront, frontImagePreview, frontImageUrl, frontImageFile]);

  // Handle Front Image file select
  const handleFrontFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setErrorMessage("Please select a valid image file (JPG, PNG, WebP).");
      return;
    }

    setFrontImageFile(file);
    const objectUrl = URL.createObjectURL(file);
    setFrontImagePreview(objectUrl);
    setFrontImageUrl("");
    setErrorMessage(null);
  };

  // Handle Inside Image file select
  const handleInsideFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setErrorMessage("Please select a valid image file (JPG, PNG, WebP).");
      return;
    }

    setInsideImageFile(file);
    const objectUrl = URL.createObjectURL(file);
    setInsideImagePreview(objectUrl);
    setInsideImageUrl("");
    setErrorMessage(null);
  };

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    // Validation
    if (!title.trim()) {
      setErrorMessage("Project name / title is required.");
      return;
    }

    const finalSlug = slug.trim() || slugify(title);
    if (!finalSlug) {
      setErrorMessage("Please provide a valid project identifier slug.");
      return;
    }

    if (!websiteUrl.trim()) {
      setErrorMessage("Please enter the live website URL.");
      return;
    }

    const effectiveFrontImage = frontImagePreview || frontImageUrl;
    if (!effectiveFrontImage && !frontImageFile) {
      setErrorMessage("Please upload or provide a URL for the Front Image (Card Cover).");
      return;
    }

    setIsSubmitting(true);
    try {
      let finalFrontUrl = frontImageUrl.trim();
      let finalInsideUrl = insideImageUrl.trim();

      // Upload Front Image if a file was selected
      if (frontImageFile) {
        setStatusMessage("Uploading front cover image...");
        finalFrontUrl = await uploadProjectImage(frontImageFile);
      }

      // Upload Inside Image if needed
      if (sameAsFront) {
        finalInsideUrl = finalFrontUrl;
      } else if (insideImageFile) {
        setStatusMessage("Uploading inside preview image...");
        finalInsideUrl = await uploadProjectImage(insideImageFile);
      } else if (!finalInsideUrl) {
        finalInsideUrl = finalFrontUrl;
      }

      setStatusMessage("Saving project to Firestore...");

      const newProject: ClientProject = {
        id: finalSlug,
        title: category.trim() || title.trim(),
        websiteName: title.trim(),
        description: cardDescription.trim() || `${title} website design and development showcase.`,
        websiteDescription:
          insideDescription.trim() ||
          cardDescription.trim() ||
          `${title} - High performance website with modern design and seamless user experience.`,
        websiteUrl: websiteUrl.trim().startsWith("http") ? websiteUrl.trim() : `https://${websiteUrl.trim()}`,
        image: finalFrontUrl,
        insideImage: finalInsideUrl,
        category: category.trim() || "Portfolio",
        screenshots: [
          {
            src: finalInsideUrl,
            alt: `${title} preview`,
            ratio: 16 / 9,
          },
        ],
        isCustom: true,
        createdAt: projectToEdit?.createdAt || Date.now(),
      };

      await saveCustomProject(newProject);
      setStatusMessage("Project saved successfully!");
      onSuccess(newProject);
      onClose();
    } catch (err: unknown) {
      console.error("Error creating project:", err);
      const msg = err instanceof Error ? err.message : "Failed to save project. Please check network.";
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
      setStatusMessage("");
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 overflow-y-auto bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-3xl rounded-2xl bg-white shadow-2xl border border-zinc-200 overflow-hidden max-h-[92vh] flex flex-col my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-100 px-6 py-5 bg-gradient-to-r from-zinc-50 to-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-950 text-white shadow-sm">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-zinc-900 tracking-tight">
                {projectToEdit ? "Edit Client Project" : "Add New Client Project"}
              </h2>
              <p className="text-xs text-zinc-500">
                Adds a new showcase box to &quot;Our Clients Experience&quot; and creates the detail page
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-full p-2 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Form Content */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {errorMessage && (
            <div className="flex items-center gap-2 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* 1. Project Title & URL */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-700 mb-1.5">
                Client / Project Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="e.g. Sathya Photography Studio"
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50/50 px-3.5 py-2.5 text-sm text-zinc-900 placeholder-zinc-400 focus:border-zinc-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-zinc-900 transition-all"
                required
              />
              <p className="mt-1 text-[11px] text-zinc-400">
                URL path: <code className="text-zinc-600">/work/{slug || "..."}</code>
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-700 mb-1.5">
                Live Website URL <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Globe className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                <input
                  type="text"
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  placeholder="https://example.com"
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50/50 pl-10 pr-3.5 py-2.5 text-sm text-zinc-900 placeholder-zinc-400 focus:border-zinc-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-zinc-900 transition-all"
                  required
                />
              </div>
              <p className="mt-1 text-[11px] text-zinc-400">
                Opens when clicking &quot;Visit Live Website&quot;
              </p>
            </div>
          </div>

          {/* Category / Sub-tag */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-700 mb-1.5">
                Category / Badge Tag
              </label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g. Photography Studio, Gym, E-Commerce"
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50/50 px-3.5 py-2.5 text-sm text-zinc-900 placeholder-zinc-400 focus:border-zinc-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-zinc-900 transition-all"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-700 mb-1.5">
                Custom Page Slug (Optional)
              </label>
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(slugify(e.target.value))}
                placeholder="e.g. sathya-photography"
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50/50 px-3.5 py-2.5 text-sm text-zinc-900 placeholder-zinc-400 focus:border-zinc-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-zinc-900 transition-all font-mono text-xs"
              />
            </div>
          </div>

          <div className="h-px bg-zinc-100 my-2" />

          {/* 2. Front Image (Carousel Card Box) */}
          <div className="rounded-xl border border-zinc-200 bg-zinc-50/40 p-4 sm:p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <label className="text-sm font-semibold text-zinc-900 flex items-center gap-1.5">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-zinc-900 text-[10px] text-white font-bold">1</span>
                  Front Image (Card Cover in Carousel) <span className="text-red-500">*</span>
                </label>
                <p className="text-xs text-zinc-500">
                  Thumbnail image displayed on the front card box in &quot;Our Clients Experience&quot;
                </p>
              </div>

              {/* Mode switch */}
              <div className="flex bg-zinc-100 p-0.5 rounded-lg border border-zinc-200 text-xs">
                <button
                  type="button"
                  onClick={() => setFrontImageMode("upload")}
                  className={`px-3 py-1 rounded-md font-medium transition-all ${
                    frontImageMode === "upload"
                      ? "bg-white text-zinc-900 shadow-xs"
                      : "text-zinc-600 hover:text-zinc-900"
                  }`}
                >
                  Upload File
                </button>
                <button
                  type="button"
                  onClick={() => setFrontImageMode("url")}
                  className={`px-3 py-1 rounded-md font-medium transition-all ${
                    frontImageMode === "url"
                      ? "bg-white text-zinc-900 shadow-xs"
                      : "text-zinc-600 hover:text-zinc-900"
                  }`}
                >
                  Image URL
                </button>
              </div>
            </div>

            {frontImageMode === "upload" ? (
              <div className="space-y-3">
                <input
                  type="file"
                  accept="image/*"
                  ref={frontFileInputRef}
                  onChange={handleFrontFileChange}
                  className="hidden"
                />
                <div
                  onClick={() => frontFileInputRef.current?.click()}
                  className="border-2 border-dashed border-zinc-300 hover:border-zinc-900 rounded-xl p-5 text-center cursor-pointer transition-colors bg-white hover:bg-zinc-50/50"
                >
                  {frontImagePreview ? (
                    <div className="relative aspect-[16/10] max-h-48 mx-auto rounded-lg overflow-hidden border border-zinc-200 shadow-sm">
                      <img
                        src={frontImagePreview}
                        alt="Front Preview"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 hover:opacity-100 flex items-center justify-center transition-opacity text-white text-xs font-medium">
                        Click to change image
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-4">
                      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-zinc-100 text-zinc-600 mb-2">
                        <Upload className="h-5 w-5" />
                      </div>
                      <p className="text-sm font-medium text-zinc-800">
                        Click to upload front card image
                      </p>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        PNG, JPG, WebP up to 10MB
                      </p>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div>
                <div className="relative">
                  <LinkIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                  <input
                    type="url"
                    value={frontImageUrl}
                    onChange={(e) => {
                      setFrontImageUrl(e.target.value);
                      setFrontImagePreview(e.target.value);
                      setFrontImageFile(null);
                    }}
                    placeholder="https://example.com/cover.jpg"
                    className="w-full rounded-xl border border-zinc-200 bg-white pl-10 pr-3.5 py-2.5 text-sm text-zinc-900 placeholder-zinc-400 focus:border-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-900 transition-all"
                  />
                </div>
                {frontImagePreview && (
                  <div className="mt-3 relative aspect-[16/10] max-h-40 rounded-lg overflow-hidden border border-zinc-200">
                    <img
                      src={frontImagePreview}
                      alt="Front preview"
                      className="w-full h-full object-cover"
                      onError={() => setErrorMessage("Front Image URL is not reachable")}
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 3. Inside Image (Detail Page Hero Showcase) */}
          <div className="rounded-xl border border-zinc-200 bg-zinc-50/40 p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
              <div>
                <label className="text-sm font-semibold text-zinc-900 flex items-center gap-1.5">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-zinc-900 text-[10px] text-white font-bold">2</span>
                  Inside Image (Detail Page Hero Showcase)
                </label>
                <p className="text-xs text-zinc-500">
                  Large hero preview image shown when viewing the project at /work/{slug || "id"}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-zinc-700 select-none">
                  <input
                    type="checkbox"
                    checked={sameAsFront}
                    onChange={(e) => setSameAsFront(e.target.checked)}
                    className="rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900 h-4 w-4"
                  />
                  Same as Front Image
                </label>

                {!sameAsFront && (
                  <div className="flex bg-zinc-100 p-0.5 rounded-lg border border-zinc-200 text-xs">
                    <button
                      type="button"
                      onClick={() => setInsideImageMode("upload")}
                      className={`px-3 py-1 rounded-md font-medium transition-all ${
                        insideImageMode === "upload"
                          ? "bg-white text-zinc-900 shadow-xs"
                          : "text-zinc-600 hover:text-zinc-900"
                      }`}
                    >
                      Upload File
                    </button>
                    <button
                      type="button"
                      onClick={() => setInsideImageMode("url")}
                      className={`px-3 py-1 rounded-md font-medium transition-all ${
                        insideImageMode === "url"
                          ? "bg-white text-zinc-900 shadow-xs"
                          : "text-zinc-600 hover:text-zinc-900"
                      }`}
                    >
                      Image URL
                    </button>
                  </div>
                )}
              </div>
            </div>

            {!sameAsFront ? (
              insideImageMode === "upload" ? (
                <div className="space-y-3">
                  <input
                    type="file"
                    accept="image/*"
                    ref={insideFileInputRef}
                    onChange={handleInsideFileChange}
                    className="hidden"
                  />
                  <div
                    onClick={() => insideFileInputRef.current?.click()}
                    className="border-2 border-dashed border-zinc-300 hover:border-zinc-900 rounded-xl p-5 text-center cursor-pointer transition-colors bg-white hover:bg-zinc-50/50"
                  >
                    {insideImagePreview ? (
                      <div className="relative aspect-[16/10] max-h-48 mx-auto rounded-lg overflow-hidden border border-zinc-200 shadow-sm">
                        <img
                          src={insideImagePreview}
                          alt="Inside Preview"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-black/40 opacity-0 hover:opacity-100 flex items-center justify-center transition-opacity text-white text-xs font-medium">
                          Click to change inside image
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center py-4">
                        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-zinc-100 text-zinc-600 mb-2">
                          <Upload className="h-5 w-5" />
                        </div>
                        <p className="text-sm font-medium text-zinc-800">
                          Click to upload inside hero image
                        </p>
                        <p className="text-xs text-zinc-400 mt-0.5">
                          Large screenshot / preview of the website
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div>
                  <div className="relative">
                    <LinkIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                    <input
                      type="url"
                      value={insideImageUrl}
                      onChange={(e) => {
                        setInsideImageUrl(e.target.value);
                        setInsideImagePreview(e.target.value);
                        setInsideImageFile(null);
                      }}
                      placeholder="https://example.com/inside-hero.jpg"
                      className="w-full rounded-xl border border-zinc-200 bg-white pl-10 pr-3.5 py-2.5 text-sm text-zinc-900 placeholder-zinc-400 focus:border-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-900 transition-all"
                    />
                  </div>
                  {insideImagePreview && (
                    <div className="mt-3 relative aspect-[16/10] max-h-40 rounded-lg overflow-hidden border border-zinc-200">
                      <img
                        src={insideImagePreview}
                        alt="Inside preview"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                </div>
              )
            ) : (
              <div className="p-3 bg-zinc-100/80 rounded-lg text-xs text-zinc-600 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-zinc-800 shrink-0" />
                <span>Inside image is linked to front cover image.</span>
              </div>
            )}
          </div>

          {/* 4. Descriptions */}
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-700 mb-1.5">
                Front Card Summary (Shown on carousel card)
              </label>
              <textarea
                value={cardDescription}
                onChange={(e) => setCardDescription(e.target.value)}
                rows={2}
                placeholder="e.g. A premium showcase for professional photography. Increased booking inquiries by 120% through a stunning visual portfolio."
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50/50 p-3 text-sm text-zinc-900 placeholder-zinc-400 focus:border-zinc-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-zinc-900 transition-all"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-700">
                  Inside Page Detailed Description (Shown on /work/{slug || "id"})
                </label>
                {cardDescription && (
                  <button
                    type="button"
                    onClick={() => setInsideDescription(cardDescription)}
                    className="text-[11px] text-zinc-600 hover:text-zinc-900 font-medium flex items-center gap-1"
                  >
                    <Copy className="h-3 w-3" /> Copy from summary
                  </button>
                )}
              </div>
              <textarea
                value={insideDescription}
                onChange={(e) => setInsideDescription(e.target.value)}
                rows={3}
                placeholder="e.g. High-end photography portfolio with dynamic galleries, smooth cinematic transitions, and an integrated booking system."
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50/50 p-3 text-sm text-zinc-900 placeholder-zinc-400 focus:border-zinc-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-zinc-900 transition-all"
              />
            </div>
          </div>
        </form>

        {/* Footer actions */}
        <div className="border-t border-zinc-100 px-6 py-4 bg-zinc-50/70 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs text-zinc-500 flex items-center gap-2">
            {isSubmitting && (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-zinc-900" />
                <span className="font-medium text-zinc-700">{statusMessage}</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-xl"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="rounded-xl bg-zinc-950 text-white hover:bg-zinc-800 shadow-md hover:shadow-lg transition-all min-w-[140px]"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : projectToEdit ? (
                "Update Project"
              ) : (
                "Add Client Project"
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
