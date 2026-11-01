"use client";

import React, { useState, useRef, useEffect } from "react";
import { motion, useInView, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ExternalLink,
  Trash2,
  CheckCircle2,
  Edit2,
  Globe,
  Loader2,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ClientProject } from "@/lib/data";
import { useAdmin } from "@/lib/AdminContext";
import { FirebaseUpload } from "@/components/ui/firebase-upload";
import { db } from "@/lib/firebase";
import { doc, setDoc, onSnapshot } from "firebase/firestore";
import { AdminProjectModal } from "@/components/sections/admin-project-modal";
import {
  fetchProjectById,
  deleteCustomProject,
} from "@/lib/projects-service";

function AnimatedImage({
  alt,
  src,
  ratio,
  onDelete,
  isAdmin,
  onClick,
  draggable,
  onDragStart,
  onDragEnter,
  onDragEnd,
  onDragOver,
}: {
  alt: string;
  src: string;
  ratio: number;
  onDelete?: () => void;
  isAdmin?: boolean;
  onClick?: () => void;
  draggable?: boolean;
  onDragStart?: (e: React.DragEvent) => void;
  onDragEnter?: (e: React.DragEvent) => void;
  onDragEnd?: (e: React.DragEvent) => void;
  onDragOver?: (e: React.DragEvent) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "0px 0px -100px 0px" });
  const [isLoading, setIsLoading] = useState(true);
  const [imgSrc, setImgSrc] = useState(src);

  return (
    <div
      ref={ref}
      className="relative w-full rounded-xl overflow-hidden bg-zinc-50 border border-zinc-200/50 shadow-[0_20px_40px_rgba(0,0,0,0.02),0_1px_3px_rgba(0,0,0,0.01)] group cursor-pointer"
      style={{ aspectRatio: ratio }}
      onClick={onClick}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragEnter={onDragEnter}
      onDragEnd={onDragEnd}
      onDragOver={onDragOver}
    >
      <div
        className="absolute inset-0 bg-zinc-100 animate-pulse"
        style={{ opacity: isLoading ? 1 : 0, transition: "opacity 0.5s ease" }}
      />
      <img
        alt={alt}
        src={imgSrc}
        className={`size-full object-cover transition-all duration-1000 ease-[0.16,1,0.3,1] ${
          isInView && !isLoading ? "opacity-100 scale-100" : "opacity-0 scale-[1.02]"
        }`}
        onLoad={() => setIsLoading(false)}
        loading="lazy"
        onContextMenu={(e) => e.preventDefault()}
        draggable="false"
        onError={() =>
          setImgSrc(
            `https://placehold.co/800x450/ebeaff/2019fe?text=${encodeURIComponent(
              alt
            )}`
          )
        }
      />
      {isAdmin && onDelete && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          className="absolute top-3 right-3 p-2 bg-red-600/90 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-700 shadow-md"
          title="Delete Image"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

export function WorkDetailClient({
  client: initialClient,
  projectId,
}: {
  client?: ClientProject | null;
  projectId?: string;
}) {
  const router = useRouter();
  const { isAdmin } = useAdmin();

  const [client, setClient] = useState<ClientProject | null>(initialClient || null);
  const [isLoadingProject, setIsLoadingProject] = useState(!initialClient && !!projectId);

  const [images, setImages] = useState<{ src: string; alt: string; ratio: number }[]>([]);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<{ message: string; id: number } | null>(null);
  const [imageToDelete, setImageToDelete] = useState<number | null>(null);

  // Edit Modal state
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  // If initialClient wasn't provided, fetch by projectId (client-side dynamic lookup fallback)
  useEffect(() => {
    if (!client && projectId) {
      setIsLoadingProject(true);
      fetchProjectById(projectId)
        .then((fetched) => {
          if (fetched) {
            setClient(fetched);
          }
        })
        .finally(() => {
          setIsLoadingProject(false);
        });
    }
  }, [client, projectId]);

  // Load images from Firestore
  useEffect(() => {
    if (!client?.id) return;
    const docRef = doc(db, "galleries", client.id);
    const unsubscribe = onSnapshot(
      docRef,
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          if (data.images && Array.isArray(data.images)) {
            setImages(data.images);
          } else {
            setImages([]);
          }
        } else {
          setImages([]);
        }
      },
      (error) => {
        console.error("Error fetching gallery:", error);
        setImages([]);
      }
    );

    return () => unsubscribe();
  }, [client?.id]);

  useEffect(() => {
    if (toastMsg) {
      const timer = setTimeout(() => {
        setToastMsg(null);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [toastMsg]);

  const saveImages = async (
    newImages: { src: string; alt: string; ratio: number }[]
  ) => {
    if (!client?.id) return;
    setImages(newImages); // Optimistic UI update
    try {
      const docRef = doc(db, "galleries", client.id);
      await setDoc(docRef, { images: newImages }, { merge: true });
    } catch (error) {
      console.error("Error saving images to Firestore:", error);
      setToastMsg({
        message: "Failed to save images. Check console.",
        id: Date.now(),
      });
    }
  };

  const handleUploadSuccess = (urls: string[]) => {
    if (!client) return;
    const newImages = urls.map((url, i) => ({
      src: url,
      alt: `${client.websiteName || client.title} - Image ${images.length + i + 1}`,
      ratio: 1.5,
    }));

    const updated = [...newImages, ...images];
    saveImages(updated);
    setToastMsg({
      message: `${urls.length} image(s) uploaded successfully!`,
      id: Date.now(),
    });
  };

  const confirmDelete = () => {
    if (imageToDelete !== null) {
      const updated = images.filter((_, index) => index !== imageToDelete);
      saveImages(updated);
      setImageToDelete(null);
    }
  };

  const handleDeleteEntireProject = async () => {
    if (!client) return;
    const confirmed = window.confirm(
      `Are you sure you want to delete this project "${client.websiteName || client.title}"?`
    );
    if (!confirmed) return;

    try {
      await deleteCustomProject(client.id);
      router.push("/#portfolio");
    } catch (err) {
      console.error("Error deleting project:", err);
      alert("Failed to delete project. Please check network.");
    }
  };

  const dragItem = useRef<number | null>(null);
  const dragOverItem = useRef<number | null>(null);

  const handleDragStart = (e: React.DragEvent, position: number) => {
    dragItem.current = position;
  };

  const handleDragEnter = (e: React.DragEvent, position: number) => {
    dragOverItem.current = position;
  };

  const handleDragEnd = () => {
    if (
      dragItem.current !== null &&
      dragOverItem.current !== null &&
      dragItem.current !== dragOverItem.current
    ) {
      const newImages = [...images];
      const draggedItemContent = newImages[dragItem.current];
      newImages.splice(dragItem.current, 1);
      newImages.splice(dragOverItem.current, 0, draggedItemContent);
      saveImages(newImages);
    }
    dragItem.current = null;
    dragOverItem.current = null;
  };

  if (isLoadingProject) {
    return (
      <main className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-zinc-900" />
          <p className="text-sm font-medium text-zinc-600">Loading project...</p>
        </div>
      </main>
    );
  }

  if (!client) {
    return (
      <main className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="text-center max-w-md bg-white p-8 rounded-2xl border border-zinc-200 shadow-sm">
          <h2 className="text-2xl font-bold text-zinc-900 mb-2">Project Not Found</h2>
          <p className="text-sm text-zinc-600 mb-6">
            The project you are looking for may have been removed or does not exist.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-zinc-950 text-white text-sm font-medium hover:bg-zinc-800 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </Link>
        </div>
      </main>
    );
  }

  // Inside image priority: client.insideImage -> client.image
  const heroDisplayImage = client.insideImage || client.image;

  return (
    <main className="min-h-screen bg-slate-50 selection:bg-zinc-200">
      <div className="container mx-auto px-4 pt-28 pb-8 md:pt-36 md:pb-16 max-w-7xl">
        {/* Navigation & Breadcrumb */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          className="mb-12 md:mb-20 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div>
            <nav aria-label="Breadcrumb" className="text-sm text-zinc-500 mb-6">
              <ol className="flex items-center gap-2 flex-wrap">
                <li>
                  <Link href="/" className="hover:text-zinc-900 transition-colors">
                    Home
                  </Link>
                </li>
                <li aria-hidden="true" className="text-zinc-300">
                  /
                </li>
                <li>
                  <Link
                    href="/#portfolio"
                    className="hover:text-zinc-900 transition-colors"
                  >
                    Portfolio
                  </Link>
                </li>
                <li aria-hidden="true" className="text-zinc-300">
                  /
                </li>
                <li className="text-zinc-900 font-medium">
                  {client.websiteName || client.title}
                </li>
              </ol>
            </nav>

            <Link
              href="/"
              className="inline-flex items-center gap-2 text-sm font-medium text-zinc-500 hover:text-zinc-900 transition-colors group"
            >
              <div className="flex items-center justify-center w-8 h-8 rounded-full bg-white border border-zinc-200 group-hover:border-zinc-300 shadow-sm transition-all group-hover:-translate-x-1">
                <ArrowLeft className="w-4 h-4" />
              </div>
              Back to Home
            </Link>
          </div>

          {/* Admin Badges & Actions */}
          {isAdmin && (
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                <Sparkles className="w-3.5 h-3.5" /> Admin Access
              </span>
              <button
                onClick={() => setIsEditModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white hover:bg-zinc-100 text-zinc-800 border border-zinc-300 shadow-xs transition-colors"
              >
                <Edit2 className="w-3.5 h-3.5" /> Edit Project
              </button>
              {client.isCustom && (
                <button
                  onClick={handleDeleteEntireProject}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-red-600 hover:bg-red-700 text-white shadow-xs transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
              )}
            </div>
          )}
        </motion.div>

        {/* Hero Section */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-start mb-24"
        >
          <div className="lg:col-span-5 lg:sticky lg:top-24">
            <p className="text-zinc-900 font-medium text-sm tracking-wider uppercase mb-4">
              {client.title}
            </p>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-medium text-zinc-950 mb-6 tracking-tight">
              {client.websiteName || client.title}
            </h1>
            <p className="text-lg md:text-xl text-zinc-600 mb-8 max-w-lg leading-relaxed">
              {client.websiteDescription || client.description}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={client.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-zinc-950 text-white text-sm font-medium hover:bg-zinc-800 hover:shadow-xl hover:shadow-zinc-950/10 transition-all active:scale-[0.98]"
              >
                Visit Live Website
                <ExternalLink className="w-4 h-4" />
              </a>

              {isAdmin && (
                <button
                  onClick={() => setIsEditModalOpen(true)}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-white text-zinc-900 border border-zinc-300 text-sm font-medium hover:bg-zinc-50 transition-all shadow-xs"
                >
                  <Edit2 className="w-4 h-4" />
                  Edit Project Details
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="w-full aspect-[4/3] md:aspect-[16/10] rounded-2xl overflow-hidden bg-zinc-100 shadow-[0_20px_40px_rgba(0,0,0,0.04),0_1px_3px_rgba(0,0,0,0.02)] border border-zinc-200/60 relative">
              <img
                src={heroDisplayImage}
                alt={client.websiteName || client.title}
                className="w-full h-full object-cover"
                onError={(e) => {
                  if (client.image && heroDisplayImage !== client.image) {
                    e.currentTarget.src = client.image;
                  } else {
                    e.currentTarget.src = `https://placehold.co/1200x800/ebeaff/2019fe?text=${encodeURIComponent(
                      client.websiteName || client.title
                    )}`;
                  }
                  e.currentTarget.onerror = null;
                }}
              />
              <div className="absolute inset-0 ring-1 ring-inset ring-black/5 rounded-2xl"></div>
            </div>
          </div>
        </motion.div>

        {/* Masonry Gallery */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
        >
          <div className="flex items-center gap-4 mb-6">
            <h2 className="text-2xl md:text-3xl font-medium text-zinc-900">
              Gallery
            </h2>
            <div className="flex-1 h-px bg-zinc-200"></div>
          </div>

          {isAdmin && (
            <FirebaseUpload
              onUploadSuccess={handleUploadSuccess}
              maxFilesPerUpload={5}
            />
          )}

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {images.map((shot, index) => (
              <AnimatedImage
                key={`gallery-${index}-${shot.src}`}
                alt={shot.alt}
                src={shot.src}
                ratio={shot.ratio}
                isAdmin={isAdmin}
                onDelete={() => setImageToDelete(index)}
                onClick={() => setSelectedImage(shot.src)}
                draggable={isAdmin}
                onDragStart={(e) => isAdmin && handleDragStart(e, index)}
                onDragEnter={(e) => isAdmin && handleDragEnter(e, index)}
                onDragEnd={isAdmin ? handleDragEnd : undefined}
                onDragOver={(e) => e.preventDefault()}
              />
            ))}
          </div>
        </motion.div>

        {/* Related Services & Local Regions */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.3 }}
          className="mt-20 pt-16 border-t border-zinc-200/60"
        >
          <div className="grid md:grid-cols-2 gap-12">
            <div>
              <h3 className="text-xl font-medium text-zinc-900 mb-6">
                Our Development Services
              </h3>
              <p className="text-zinc-600 text-sm mb-6 leading-relaxed">
                Need a similar website or customized app for your business? We offer end-to-end design, development, and optimization services.
              </p>
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/services/website-development"
                  className="px-4 py-2 bg-white border border-zinc-200 text-zinc-600 rounded-full text-xs hover:border-zinc-400 hover:text-zinc-900 transition-all font-medium"
                >
                  Website Development
                </Link>
                <Link
                  href="/services/ecommerce-development"
                  className="px-4 py-2 bg-white border border-zinc-200 text-zinc-600 rounded-full text-xs hover:border-zinc-400 hover:text-zinc-900 transition-all font-medium"
                >
                  E-commerce Solutions
                </Link>
                <Link
                  href="/services/mobile-app-development"
                  className="px-4 py-2 bg-white border border-zinc-200 text-zinc-600 rounded-full text-xs hover:border-zinc-400 hover:text-zinc-900 transition-all font-medium"
                >
                  Mobile App Development
                </Link>
              </div>
            </div>
            <div>
              <h3 className="text-xl font-medium text-zinc-900 mb-6">
                Areas We Serve
              </h3>
              <p className="text-zinc-600 text-sm mb-6 leading-relaxed">
                We design and build websites for local businesses across Chennai, Tambaram, Guindy, and surrounding areas.
              </p>
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/locations/chennai"
                  className="px-4 py-2 bg-white border border-zinc-200 text-zinc-600 rounded-full text-xs hover:border-zinc-400 hover:text-zinc-900 transition-all font-medium"
                >
                  Chennai
                </Link>
                <Link
                  href="/locations/tambaram"
                  className="px-4 py-2 bg-white border border-zinc-200 text-zinc-600 rounded-full text-xs hover:border-zinc-400 hover:text-zinc-900 transition-all font-medium"
                >
                  Tambaram
                </Link>
                <Link
                  href="/locations/guindy"
                  className="px-4 py-2 bg-white border border-zinc-200 text-zinc-600 rounded-full text-xs hover:border-zinc-400 hover:text-zinc-900 transition-all font-medium"
                >
                  Guindy
                </Link>
                <Link
                  href="/locations"
                  className="px-4 py-2 bg-white border border-zinc-200 text-zinc-600 rounded-full text-xs hover:border-zinc-400 hover:text-zinc-900 transition-all font-medium"
                >
                  More Areas →
                </Link>
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Lightbox Modal */}
      {selectedImage && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center bg-black/95 backdrop-blur-md p-4 sm:p-8 animate-in fade-in duration-200"
          onClick={() => setSelectedImage(null)}
        >
          <button
            className="absolute top-4 right-4 md:top-8 md:right-8 text-white/50 hover:text-white transition-colors p-2"
            onClick={() => setSelectedImage(null)}
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
          <img
            src={selectedImage}
            alt="Full screen preview"
            className="max-w-full max-h-full w-[85vw] h-[85vh] object-contain select-none"
            onContextMenu={(e) => e.preventDefault()}
            draggable="false"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      {/* Toast Notification */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            key={toastMsg.id}
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            className="fixed bottom-6 right-6 z-[300] flex items-center gap-3 bg-emerald-50 border border-emerald-200 text-emerald-800 px-5 py-4 rounded-xl shadow-lg shadow-emerald-500/10"
          >
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            <span className="font-medium text-sm">{toastMsg.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete Image Confirmation Modal */}
      <AnimatePresence>
        {imageToDelete !== null && (
          <div className="fixed inset-0 z-[400] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm relative"
            >
              <div className="mb-6">
                <div className="w-12 h-12 bg-red-50 rounded-full flex items-center justify-center mb-4">
                  <Trash2 className="w-6 h-6 text-red-600" />
                </div>
                <h3 className="text-xl font-bold text-zinc-900">Delete Image</h3>
                <p className="text-sm text-zinc-500 mt-1">
                  Are you sure you want to delete this image from your gallery? This action cannot be undone.
                </p>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setImageToDelete(null)}
                  className="flex-1 px-4 py-2.5 rounded-xl border border-zinc-200 text-zinc-700 font-medium hover:bg-zinc-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmDelete}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-red-600 text-white font-medium hover:bg-red-700 transition-colors"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Admin Edit Modal */}
      <AdminProjectModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        projectToEdit={client}
        onSuccess={(updated) => {
          setClient(updated);
          setToastMsg({
            message: "Project updated successfully!",
            id: Date.now(),
          });
        }}
      />
    </main>
  );
}
