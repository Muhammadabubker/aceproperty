import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

// ==========================================
// 1. CLOUDINARY & FIREBASE CONFIGURATION
// ==========================================
const CLOUDINARY_CLOUD_NAME = "tulzvcya";
// IMPORTANT: Enter your Unsigned Upload Preset NAME from Cloudinary Settings -> Upload (NOT a URL)
const CLOUDINARY_UPLOAD_PRESET = "aceproperty_unsigned";

const firebaseConfig = {
  apiKey: "AIzaSyD-Use-VkEP4eXEEFQKtdZnNRdRRjMcldk",
  authDomain: "aceproperty-8a02d.firebaseapp.com",
  projectId: "aceproperty-8a02d",
  storageBucket: "aceproperty-8a02d.firebasestorage.app",
  messagingSenderId: "195642216443",
  appId: "1:195642216443:web:ce5cfca78fd1c46d01855e",
  measurementId: "G-RDT5E0XYQC"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// ==========================================
// 2. DOM ELEMENTS & LIVE GOOGLE MAP
// ==========================================
const MAPS_BASE = "https://" + "maps." + "google." + "com/maps?q=";
const MAPS_PARAMS = "&t=&z=15&ie=UTF8&iwloc=&output=embed";

const partyRole = document.getElementById("partyRole");
const sellerOnlySection = document.getElementById("sellerOnlySection");
const picInputs = [
  document.getElementById("pic1"),
  document.getElementById("pic2"),
  document.getElementById("pic3")
];
const videoClipInput = document.getElementById("videoClip");

const installmentsSelect = document.getElementById("installments");
const installmentDetailsBox = document.getElementById("installmentDetailsBox");

const addressInput = document.getElementById("propertyAddress");
const detectLocationBtn = document.getElementById("detectLocationBtn");
const mapCoordsInput = document.getElementById("mapCoords");
const liveGoogleMap = document.getElementById("liveGoogleMap");
const propertyForm = document.getElementById("propertyEntryForm");
const publishBtn = propertyForm ? propertyForm.querySelector("button[type='submit']") : null;

const listingsGrid = document.getElementById("listings-grid") || document.getElementById("propertiesGrid");
const filterRole = document.getElementById("filterRole");
const filterCategory = document.getElementById("filterCategory");
const filterSearch = document.getElementById("filterSearch");

let allListings = [];

// Load default map centered on Faisalabad
if (liveGoogleMap) {
  liveGoogleMap.src = MAPS_BASE + "Faisalabad,Pakistan" + MAPS_PARAMS;
}

// Toggle Seller-only fields
if (partyRole && sellerOnlySection) {
  partyRole.addEventListener("change", () => {
    const isSeller = partyRole.value === "Seller";
    sellerOnlySection.style.display = isSeller ? "block" : "none";
    picInputs.forEach(input => {
      if (input) input.required = isSeller;
    });
  });
}

// Toggle Installment Plan details
if (installmentsSelect && installmentDetailsBox) {
  installmentsSelect.addEventListener("change", () => {
    const hasInstallments = installmentsSelect.value.startsWith("Yes");
    installmentDetailsBox.style.display = hasInstallments ? "block" : "none";
  });
}

// Update Live Google Map when address is typed
if (addressInput && liveGoogleMap) {
  let addressTimer;
  addressInput.addEventListener("input", () => {
    clearTimeout(addressTimer);
    addressTimer = setTimeout(() => {
      const queryText = encodeURIComponent(addressInput.value.trim());
      if (queryText) {
        liveGoogleMap.src = MAPS_BASE + queryText + MAPS_PARAMS;
      }
    }, 800);
  });
}

// Use Device Live GPS Location
if (detectLocationBtn && liveGoogleMap) {
  detectLocationBtn.addEventListener("click", () => {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser.");
      return;
    }
    detectLocationBtn.textContent = "Locating...";
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude.toFixed(6);
        const lng = position.coords.longitude.toFixed(6);
        if (mapCoordsInput) mapCoordsInput.value = `${lat}, ${lng}`;
        liveGoogleMap.src = MAPS_BASE + `${lat},${lng}` + "&t=&z=16&ie=UTF8&iwloc=&output=embed";
        detectLocationBtn.textContent = "📍 Location Updated";
      },
      () => {
        alert("Unable to retrieve your location. Please allow location access or enter the address manually.");
        detectLocationBtn.textContent = "📍 Use My Live GPS Location";
      }
    );
  });
}

// ==========================================
// 3. CLOUDINARY MEDIA UPLOAD HELPER
// ==========================================
async function uploadToCloudinary(file, resourceType = "auto") {
  if (!file) return null;
  const uploadUrl = `https://cloudinary.com{CLOUDINARY_CLOUD_NAME}/${resourceType}/upload`;
  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);

  const response = await fetch(uploadUrl, { method: "POST", body: formData });
  if (!response.ok) {
    const errText = await response.text();
    throw new Error("Cloudinary upload failed: " + errText);
  }
  const data = await response.json();
  return data.secure_url;
}

// ==========================================
// 4. REAL-TIME FIRESTORE LISTENER & RENDER
// ==========================================
const propsQuery = query(collection(db, "properties"), orderBy("createdAt", "desc"));

onSnapshot(
  propsQuery,
  (snapshot) => {
    allListings = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    updateCounters();
    renderProperties();
  },
  (error) => {
    console.error("Firestore read error:", error);
    if (listingsGrid) {
      listingsGrid.innerHTML = `<p style="color:#b91c1c;">Error loading properties: ${error.message}</p>`;
    }
  }
);

function updateCounters() {
  const totalEl = document.getElementById("total-count");
  const commEl = document.getElementById("comm-count");
  const domEl = document.getElementById("dom-count");
  const indEl = document.getElementById("ind-count");

  if (totalEl) totalEl.textContent = allListings.length;
  if (commEl) commEl.textContent = allListings.filter(p => p.category === "Commercial").length;
  if (domEl) domEl.textContent = allListings.filter(p => p.category === "Domestic").length;
  if (indEl) indEl.textContent = allListings.filter(p => p.category === "Industrial").length;
}

function renderProperties() {
  if (!listingsGrid) return;

  const roleVal = filterRole ? filterRole.value : "all";
  const catVal = filterCategory ? filterCategory.value : "all";
  const searchVal = filterSearch ? filterSearch.value.toLowerCase().trim() : "";

  const filtered = allListings.filter((item) => {
    const matchRole = roleVal === "all" || item.role === roleVal;
    const matchCat = catVal === "all" || item.category === catVal;
    const matchSearch =
      !searchVal ||
      (item.address && item.address.toLowerCase().includes(searchVal)) ||
      (item.area && item.area.toLowerCase().includes(searchVal)) ||
      (item.road && item.road.toLowerCase().includes(searchVal)) ||
      (item.demand && item.demand.toLowerCase().includes(searchVal));
    return matchRole && matchCat && matchSearch;
  });

  if (filtered.length === 0) {
    listingsGrid.innerHTML = "<p>No properties found matching your filter. Post a property below!</p>";
    return;
  }

  listingsGrid.innerHTML = filtered
    .map((item) => {
      const photos = item.photos || [];
      const mainImg = photos[0] || "https://placeholder.com";
      const mapQuery = encodeURIComponent(item.coordinates || item.address || "Faisalabad");
      const mapLink = MAPS_BASE + mapQuery;

      const thumbsHtml = photos
        .map(
          (src, idx) =>
            `<img src="${src}" class="thumb-img" alt="Photo ${idx + 1}" onclick="this.closest('.media-panel').querySelector('.main-photo').src='${src}'">`
        )
        .join("");

      const videoPill = item.videoUrl
        ? `<a href="${item.videoUrl}" target="_blank" class="media-pill">🎬 Watch Video Clip</a>`
        : "";

      return `
        <div class="prop-card">
          <div class="media-panel">
            <div>
              <img src="${mainImg}" class="main-photo" alt="Property Main Photo">
              <div class="thumb-row">${thumbsHtml}</div>
            </div>
            <div class="media-links">
              ${videoPill}
              <a href="${mapLink}" target="_blank" class="media-pill">📍 Open Google Map</a>
            </div>
          </div>

          <div class="data-panel">
            <div>
              <div>
                <span class="badge badge-role">${item.role || ""}</span>
                <span class="badge">${item.category || ""}</span>
                <span class="badge">${item.road || ""}</span>
                ${
                  item.installments && item.installments.startsWith("Yes")
                    ? `<span class="badge badge-inst">Installments: ${item.installmentPlan || "Yes"}</span>`
                    : ""
                }
              </div>

              <div class="prop-price">Demand: ${item.demand || ""}</div>

              <div class="specs-grid">
                <div class="spec-item"><strong>Area:</strong> ${item.area || "-"}</div>
                <div class="spec-item"><strong>Covered:</strong> ${item.coveredArea || "-"}</div>
                <div class="spec-item"><strong>Floors:</strong> ${item.floors || "-"}</div>
                <div class="spec-item"><strong>Shops:</strong> ${item.shops || "-"}</div>
                <div class="spec-item"><strong>Rooms:</strong> ${item.rooms || "-"}</div>
                <div class="spec-item"><strong>Baths:</strong> ${item.baths || "-"}</div>
