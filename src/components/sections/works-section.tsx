"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Edit2,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
} from "@/components/ui/carousel";
import Link from "next/link";
import { clients as defaultClients, type ClientProject } from "@/lib/data";
import { useAdmin } from "@/lib/AdminContext";
import { AdminProjectModal } from "@/components/sections/admin-project-modal";
import {
  subscribeCustomProjects,
  deleteCustomProject,
} from "@/lib/projects-service";

/* ──────────────────────────────────────────────
   Main Export
   ────────────────────────────────────────────── */

export function WorksSection() {
  const { isAdmin } = useAdmin();
  const [carouselApi, setCarouselApi] = useState<CarouselApi>();
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);
  const [currentSlide, setCurrentSlide] = useState(0);

  // Projects list: merged static defaults + custom admin projects
  const [customProjects, setCustomProjects] = useState<ClientProject[]>([]);
  const [hiddenDefaultIds, setHiddenDefaultIds] = useState<string[]>([]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("tnwebz_hidden_projects");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          queueMicrotask(() => setHiddenDefaultIds(parsed));
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Modal & Toast states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [projectToEdit, setProjectToEdit] = useState<ClientProject | null>(null);
  const [toastMsg, setToastMsg] = useState<{ message: string; id: number } | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Subscribe to custom projects from Firestore
  useEffect(() => {
    const unsubscribe = subscribeCustomProjects((customs) => {
      setCustomProjects(customs);
    });
    return () => unsubscribe();
  }, []);

  const customIds = new Set(customProjects.map(project => project.id));
  const hiddenSet = new Set(hiddenDefaultIds);
  const allProjects = [
    ...customProjects,
    ...defaultClients.filter(project => !customIds.has(project.id) && !hiddenSet.has(project.id)),
  ];

  // Toast auto-dismiss
  useEffect(() => {
    if (toastMsg) {
      const timer = setTimeout(() => {
        setToastMsg(null);
      }, 3500);
      return () => clearTimeout(timer);
    }
  }, [toastMsg]);

  useEffect(() => {
    if (!carouselApi) return;

    const updateSelection = () => {
      setCanScrollPrev(carouselApi.canScrollPrev());
      setCanScrollNext(carouselApi.canScrollNext());
      setCurrentSlide(carouselApi.selectedScrollSnap());
    };

    updateSelection();
    carouselApi.on("select", updateSelection);
    return () => {
      carouselApi.off("select", updateSelection);
    };
  }, [carouselApi]);

  const handleOpenAddModal = () => {
    setProjectToEdit(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (e: React.MouseEvent, project: ClientProject) => {
    e.preventDefault();
    e.stopPropagation();
    setProjectToEdit(project);
    setIsModalOpen(true);
  };

  const handleDeleteProject = async (e: React.MouseEvent, project: ClientProject) => {
    e.preventDefault();
    e.stopPropagation();

    const confirmed = window.confirm(
      `Are you sure you want to delete "${project.websiteName || project.title}"?`
    );
    if (!confirmed) return;

    setDeletingId(project.id);
    try {
      if (project.isCustom) {
        await deleteCustomProject(project.id);
      } else {
        const nextHidden = Array.from(new Set([...hiddenDefaultIds, project.id]));
        setHiddenDefaultIds(nextHidden);
        localStorage.setItem("tnwebz_hidden_projects", JSON.stringify(nextHidden));
      }
      setToastMsg({
        message: `Project "${project.websiteName || project.title}" deleted.`,
        id: Date.now(),
      });
    } catch (err) {
      console.error("Failed to delete project:", err);
      alert("Failed to delete project. Check connection.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleSuccess = (project: ClientProject) => {
    setToastMsg({
      message: `Project "${project.websiteName}" saved successfully!`,
      id: Date.now(),
    });
  };

  const wheelLockRef = React.useRef(false);

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!carouselApi || wheelLockRef.current) return;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 20) {
      e.preventDefault();
      wheelLockRef.current = true;
      if (e.deltaX > 0) {
        carouselApi.scrollNext();
      } else {
        carouselApi.scrollPrev();
      }
      setTimeout(() => {
        wheelLockRef.current = false;
      }, 350);
    }
  };

  return (
    <section id="portfolio" className="relative py-24 md:py-32 bg-[#f5f5f3]">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 rounded-full bg-zinc-950 px-5 py-3 text-sm font-medium text-white shadow-xl animate-in fade-in slide-in-from-bottom-5 duration-300">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          <span>{toastMsg.message}</span>
        </div>
      )}

      <div className="w-full px-4 sm:px-8 lg:px-14">
        {/* Header */}
        <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-6 md:mb-14 lg:mb-16">
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <p className="text-zinc-900 font-medium text-sm tracking-wider uppercase">
                Portfolio
              </p>
              {isAdmin && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                  <Sparkles className="w-3 h-3" /> Admin Mode Active
                </span>
              )}
            </div>
            <h2 className="text-3xl font-medium md:text-4xl lg:text-5xl text-zinc-900">
              Website project portfolio
            </h2>
            <p className="max-w-lg text-zinc-600">
              Explore photography, fitness and online retail websites in the <Link href="/portfolio" className="underline underline-offset-4">TNWebz project portfolio</Link>.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Admin Add Box Button in Header */}
            {isAdmin && (
              <Button
                onClick={handleOpenAddModal}
                className="rounded-full bg-zinc-950 text-white hover:bg-zinc-800 shadow-sm hover:shadow-md transition-all gap-2 px-5 py-2.5 text-sm font-medium"
              >
                <Plus className="size-4" />
                Add Client Project
              </Button>
            )}

            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-zinc-500 mr-1 md:hidden">
                Swipe to explore
              </span>
              <Button
                size="icon"
                variant="outline"
                onClick={() => carouselApi?.scrollPrev()}
                disabled={!canScrollPrev}
                className="rounded-full border-zinc-300 bg-white/80 hover:bg-white disabled:opacity-35"
                aria-label="Previous Project"
              >
                <ArrowLeft className="size-4" />
              </Button>
              <Button
                size="icon"
                variant="outline"
                onClick={() => carouselApi?.scrollNext()}
                disabled={!canScrollNext}
                className="rounded-full border-zinc-300 bg-white/80 hover:bg-white disabled:opacity-35"
                aria-label="Next Project"
              >
                <ArrowRight className="size-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Carousel */}
      <div
        onWheel={handleWheel}
        className="relative w-full pl-4 sm:pl-8 lg:pl-14"
      >
        <Carousel
          setApi={setCarouselApi}
          opts={{
            align: "start",
            containScroll: "trimSnaps",
          }}
        >
          <CarouselContent className="-ml-4 sm:-ml-6 cursor-grab active:cursor-grabbing select-none">
            {/* 1. Admin "Add New Box" Card right at the start if Admin */}
            {isAdmin && (
              <CarouselItem className="max-w-[320px] pl-4 sm:pl-6 lg:max-w-[360px]">
                <div
                  onClick={handleOpenAddModal}
                  className="group relative h-full min-h-[27rem] max-w-full rounded-xl md:aspect-[5/4] lg:aspect-[16/9] border-2 border-dashed border-zinc-400/80 hover:border-zinc-900 bg-white/70 hover:bg-white transition-all duration-300 flex flex-col items-center justify-center p-6 text-center cursor-pointer shadow-sm hover:shadow-md"
                >
                  <div className="relative mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-zinc-950 text-white shadow-md transition-transform duration-300 group-hover:scale-110">
                    <Plus className="h-8 w-8" />
                  </div>
                  <h3 className="text-xl font-semibold text-zinc-900 mb-2">
                    Add New Client Box
                  </h3>
                  <p className="text-sm text-zinc-500 max-w-[220px] leading-relaxed mb-6">
                    Upload front card image, inside screenshot, and website URL to create a new client project.
                  </p>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-900 bg-zinc-100 hover:bg-zinc-200 px-4 py-2 rounded-full border border-zinc-200 transition-colors">
                    <Plus className="w-3.5 h-3.5" />
                    Create Showcase Box
                  </span>
                </div>
              </CarouselItem>
            )}

            {/* 2. Project Cards */}
            {allProjects.map((client) => (
              <CarouselItem
                key={client.id}
                className="max-w-[320px] pl-4 sm:pl-6 lg:max-w-[360px]"
              >
                <div className="relative group rounded-xl h-full">
                  <Link
                    href={`/work/${client.id}`}
                    draggable={false}
                    className="block rounded-xl h-full cursor-pointer"
                  >
                    <div className="relative h-full min-h-[27rem] max-w-full overflow-hidden rounded-xl md:aspect-[5/4] lg:aspect-[16/9] shadow-sm">
                      <Image
                        fill
                        draggable={false}
                        sizes="(max-width: 768px) 300px, 360px"
                        unoptimized={!client.image.startsWith("/") || client.image.startsWith("//")}
                        src={client.image}
                        alt={client.websiteName + " website preview"}
                        className="absolute h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-105"
                        onError={(e) => {
                          e.currentTarget.removeAttribute("srcset");
                          e.currentTarget.src = `https://placehold.co/800x600/ebeaff/2019fe?text=${encodeURIComponent(
                            client.websiteName || client.title
                          )}`;
                          e.currentTarget.onerror = null;
                        }}
                      />
                      <div className="absolute inset-0 h-full bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
                      
                      <div className="absolute inset-x-0 bottom-0 flex flex-col items-start p-6 text-white md:p-8">
                        <div className="mb-2 pt-4 text-xl font-semibold md:mb-3 md:pt-4 lg:pt-4">
                          {client.websiteName || client.title}
                        </div>
                        <div className="mb-8 line-clamp-2 text-white/80 md:mb-12 lg:mb-9 text-sm leading-relaxed">
                          {client.description}
                        </div>
                        <span className="flex items-center text-sm font-medium text-white group-hover:text-zinc-200 transition-colors">
                          View project{" "}
                          <ArrowRight className="ml-2 size-5 transition-transform group-hover:translate-x-1" />
                        </span>
                      </div>
                    </div>
                  </Link>

                  {/* Admin Quick Action Controls */}
                  {isAdmin && (
                    <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5 opacity-90 group-hover:opacity-100 transition-opacity">
                      {client.isCustom && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500 text-white shadow-sm">
                          Custom
                        </span>
                      )}
                      <button
                        onClick={(e) => handleOpenEditModal(e, client)}
                        className="p-2 rounded-full bg-white/90 hover:bg-white text-zinc-800 shadow-md transition-all hover:scale-105"
                        title="Edit Project Details & Images"
                        aria-label="Edit Project"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => handleDeleteProject(e, client)}
                        disabled={deletingId === client.id}
                        className="p-2 rounded-full bg-red-600/90 hover:bg-red-700 text-white shadow-md transition-all hover:scale-105"
                        title="Delete Project"
                        aria-label="Delete Project"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </CarouselItem>
            ))}
          </CarouselContent>
        </Carousel>

        {/* Side Swipe Buttons */}
        {canScrollPrev && (
          <button
            type="button"
            onClick={() => carouselApi?.scrollPrev()}
            aria-label="Swipe to previous projects"
            className="hidden md:flex items-center justify-center absolute left-3 lg:left-6 top-1/2 -translate-y-1/2 z-20 h-11 w-11 rounded-full bg-white/90 hover:bg-white text-zinc-900 shadow-lg border border-zinc-200/80 backdrop-blur-sm transition-all hover:scale-105 cursor-pointer"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}
        {canScrollNext && (
          <button
            type="button"
            onClick={() => carouselApi?.scrollNext()}
            aria-label="Swipe to next projects"
            className="hidden md:flex items-center justify-center absolute right-3 lg:right-6 top-1/2 -translate-y-1/2 z-20 h-11 w-11 rounded-full bg-white/90 hover:bg-white text-zinc-900 shadow-lg border border-zinc-200/80 backdrop-blur-sm transition-all hover:scale-105 cursor-pointer"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        )}

        {/* Dot indicators + swipe hint */}
        <div className="mt-8 flex flex-col items-center gap-3 pr-4 sm:pr-8 lg:pr-14">
          <div className="flex justify-center gap-2">
            {Array.from({ length: allProjects.length + (isAdmin ? 1 : 0) }).map(
              (_, index) => (
                <button
                  key={index}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    currentSlide === index ? "w-6 bg-zinc-900" : "w-2 bg-zinc-300 hover:bg-zinc-400"
                  }`}
                  onClick={() => carouselApi?.scrollTo(index)}
                  aria-label={`Go to slide ${index + 1}`}
                />
              )
            )}
          </div>
          <p className="text-xs text-zinc-500">
            Drag, swipe, or use arrows to see more projects
          </p>
        </div>
      </div>

      {/* Admin Project Add/Edit Modal */}
      <AdminProjectModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={handleSuccess}
        projectToEdit={projectToEdit}
      />
    </section>
  );
}
