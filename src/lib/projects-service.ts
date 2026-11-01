import { db } from "@/lib/firebase";
import { type ClientProject } from "@/lib/data";
import {
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  onSnapshot,
} from "firebase/firestore";

const LOCAL_STORAGE_KEY = "tnwebz_custom_projects";
const SETTINGS_DOC_ID = "projects";

/**
 * Generate a URL-friendly slug from title
 */
export function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-") // Replace spaces with -
    .replace(/&/g, "-and-") // Replace & with 'and'
    .replace(/[^\w\-]+/g, "") // Remove all non-word chars
    .replace(/\-\-+/g, "-") // Replace multiple - with single -
    .replace(/^-+/, "") // Trim - from start of text
    .replace(/-+$/, ""); // Trim - from end of text
}

/**
 * Upload an image file directly using Cloudinary (instant, CORS-free, 10MB limit)
 */
export async function uploadProjectImage(file: File): Promise<string> {
  const MAX_SIZE = 10 * 1024 * 1024; // 10MB
  if (file.size > MAX_SIZE) {
    throw new Error("File exceeds 10MB limit. Please choose a smaller image.");
  }

  try {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("upload_preset", "ml_default");

    const response = await fetch(
      "https://api.cloudinary.com/v1_1/dtsh613l2/image/upload",
      {
        method: "POST",
        body: formData,
      }
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(
        errorData?.error?.message || "Failed to upload image to server."
      );
    }

    const data = await response.json();
    if (data.secure_url) {
      return data.secure_url;
    }
  } catch (err) {
    console.error("Image upload error:", err);
    throw new Error(
      err instanceof Error
        ? err.message
        : "Image upload failed. Please try again or paste a direct image URL."
    );
  }

  throw new Error("Unable to upload image.");
}

/**
 * Get custom projects from local cache
 */
export function getLocalCustomProjects(): ClientProject[] {
  if (typeof window === "undefined") return [];
  try {
    const stored = localStorage.getItem(LOCAL_STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch (e) {
    console.error("Error reading projects from localStorage:", e);
    return [];
  }
}

/**
 * Save custom projects to local cache
 */
function setLocalCustomProjects(projects: ClientProject[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(projects));
  } catch (e) {
    console.error("Error saving projects to localStorage:", e);
  }
}

/**
 * Subscribe to real-time updates for custom projects
 */
export function subscribeCustomProjects(
  callback: (projects: ClientProject[]) => void
): () => void {
  // Initial fire from local storage for instant render
  const local = getLocalCustomProjects();
  if (local.length > 0) {
    callback(local);
  }

  const docRef = doc(db, "settings", SETTINGS_DOC_ID);

  const unsubscribe = onSnapshot(
    docRef,
    (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        const customProjects = (data?.customProjects as ClientProject[]) || [];
        setLocalCustomProjects(customProjects);
        callback(customProjects);
      } else {
        // If doc doesn't exist yet, pass empty or keep local
        callback(getLocalCustomProjects());
      }
    },
    (error) => {
      console.warn("Firestore projects snapshot subscription error:", error);
      callback(getLocalCustomProjects());
    }
  );

  return unsubscribe;
}

/**
 * Fetch all custom projects once
 */
export async function fetchCustomProjects(): Promise<ClientProject[]> {
  try {
    const docRef = doc(db, "settings", SETTINGS_DOC_ID);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data();
      const list = (data?.customProjects as ClientProject[]) || [];
      setLocalCustomProjects(list);
      return list;
    }
  } catch (err) {
    console.error("Error fetching projects from Firestore:", err);
  }
  return getLocalCustomProjects();
}

/**
 * Fetch single project by ID (checks Firestore custom_projects doc, settings doc, and local cache)
 */
export async function fetchProjectById(id: string): Promise<ClientProject | null> {
  try {
    // Check custom_projects collection first
    const directDocRef = doc(db, "custom_projects", id);
    const directSnap = await getDoc(directDocRef);
    if (directSnap.exists()) {
      return directSnap.data() as ClientProject;
    }

    // Check settings doc
    const settingsDocRef = doc(db, "settings", SETTINGS_DOC_ID);
    const settingsSnap = await getDoc(settingsDocRef);
    if (settingsSnap.exists()) {
      const list = (settingsSnap.data()?.customProjects as ClientProject[]) || [];
      const found = list.find((p) => p.id === id);
      if (found) return found;
    }
  } catch (err) {
    console.error(`Error fetching project ${id}:`, err);
  }

  // Fallback to local storage
  const localList = getLocalCustomProjects();
  return localList.find((p) => p.id === id) || null;
}

/**
 * Save or update a custom project in Firestore and local storage
 */
export async function saveCustomProject(project: ClientProject): Promise<void> {
  const currentList = await fetchCustomProjects();
  const existingIndex = currentList.findIndex((p) => p.id === project.id);

  let updatedList: ClientProject[];
  if (existingIndex >= 0) {
    updatedList = currentList.map((p, i) => (i === existingIndex ? project : p));
  } else {
    updatedList = [project, ...currentList];
  }

  // Optimistic local update
  setLocalCustomProjects(updatedList);

  // Firestore update 1: Save list in settings
  const settingsDocRef = doc(db, "settings", SETTINGS_DOC_ID);
  await setDoc(settingsDocRef, {
    customProjects: updatedList,
    updatedAt: Date.now(),
  }, { merge: true });

  // Firestore update 2: Save direct document for easy deep linking
  const projectDocRef = doc(db, "custom_projects", project.id);
  await setDoc(projectDocRef, {
    ...project,
    updatedAt: Date.now(),
  }, { merge: true });
}

/**
 * Delete a custom project
 */
export async function deleteCustomProject(projectId: string): Promise<void> {
  const currentList = await fetchCustomProjects();
  const updatedList = currentList.filter((p) => p.id !== projectId);

  setLocalCustomProjects(updatedList);

  // Remove from settings doc
  const settingsDocRef = doc(db, "settings", SETTINGS_DOC_ID);
  await setDoc(settingsDocRef, {
    customProjects: updatedList,
    updatedAt: Date.now(),
  }, { merge: true });

  // Remove from individual collection
  try {
    const projectDocRef = doc(db, "custom_projects", projectId);
    await deleteDoc(projectDocRef);
  } catch (err) {
    console.warn(`Could not delete direct doc for ${projectId}:`, err);
  }
}
