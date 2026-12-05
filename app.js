import { initializeApp } from "https://gstatic.com";
import {
  getFirestore,
  collection,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp
} from "https://gstatic.com";

const CLOUDINARY_CLOUD_NAME = "tulzvcya";
const CLOUDINARY_UPLOAD_PRESET = "aceproperty_unsigned";

const firebaseConfig = {
  apiKey: "AIzaSyD-Use-VkEP4eXEEFQKtdZnNRdRRjMcldk",
  authDomain: "https://firebaseapp.com",
  projectId: "aceproperty-8a02d",
  storageBucket: "aceproperty-8a02d.firebasestorage.app",
  messagingSenderId: "195642216443",
  appId: "1:195642216443:web:ce5cfca78fd1c46d01855e",
  measurementId: "G-RDT5E0XYQC"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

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

if (liveGoogleMap) {
  liveGoogleMap.src = MAPS_BASE + "Faisalabad,Pakistan" + MAPS_PARAMS;
}

if (partyRole && sellerOnlySection) {
  partyRole.addEventListener("change", () => {
    const isSeller = partyRole.value === "Seller";
    sellerOnlySection.style.display = isSeller ? "block" : "none";
    picInputs.forEach(input => {
      if (input) input.required = isSeller;
    });
  });
}

if (installmentsSelect && installmentDetailsBox) {
  installmentsSelect.addEventListener("change", () => {
    const hasInstallments = installmentsSelect.value.startsWith("Yes");
    installmentDetailsBox.style.display = hasInstallments ? "block" : "none";
  });
}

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
        detectLocationBtn.textContent = "Location Updated";
      },
      () => {
        alert("Unable to retrieve your location. Please allow location access or enter the address manually.");
        detectLocationBtn.textContent = "Use My Live GPS Location";
      }
    );
  });
}

async function uploadToCloudinary(file, resourceType = "auto") {
  if (!file) return null;
  const uploadUrl = "https://" + "api.cloudinary." + "com/v1_1/" + CLOUDINARY_CLOUD_NAME + "/" + resourceType + "/upload";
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
      const placeholderImg = "https://" + "placehold." + "co/600x400?text=ACE+PROPERTY";
      const mainImg = photos.length > 0 ? photos[0] : placeholderImg;
      const mapQuery = encodeURIComponent(item.coordinates || item.address || "Faisalabad");
      const mapLink = MAPS_BASE + mapQuery;

      const thumbsHtml = photos
        .map(
          (src, idx) =>
            `<img src="${src}" class="thumb-img" alt="Photo ${idx + 1}" onclick="this.closest('.media-panel').querySelector('.main-photo').src='${src}'">`
        )
        .join("");

      const videoPill = item.videoUrl
        ? `<a href="${item.videoUrl}" target="_blank" class="media-pill">Watch Video Clip</a>`
        : "";

      const safeAddress = (item.address || "").replace(/'/g, "\\'");
      const instBadge =
        item.installments && item.installments.startsWith("Yes")
          ? `<span class="badge badge-inst">Installments: ${item.installmentPlan || "Yes"}</span>`
          : "";
      const utilHtml =
        item.qualities && item.qualities.length
          ? `<div><strong>Utilities:</strong> ${item.qualities.join(", ")}</div>`
          : "";
      const approachHtml = item.approach ? `<div><strong>Approach:</strong> ${item.approach}</div>` : "";
      const notesHtml = item.extraQualities ? `<div><strong>Notes:</strong> ${item.extraQualities}</div>` : "";

      return (
        `<div class="prop-card">` +
        `<div class="media-panel">` +
        `<div><img src="${mainImg}" class="main-photo" alt="Property Main Photo"><div class="thumb-row">${thumbsHtml}</div></div>` +
        `<div class="media-links">${videoPill}<a href="${mapLink}" target="_blank" class="media-pill">Open Google Map</a></div>` +
        `</div>` +
        `<div class="data-panel">` +
        `<div>` +
        `<div><span class="badge badge-role">${item.role || ""}</span><span class="badge">${item.category || ""}</span><span class="badge">${item.road || ""}</span>${instBadge}</div>` +
        `<div class="prop-price">Demand: ${item.demand || ""}</div>` +
        `<div class="specs-grid">` +
        `<div class="spec-item"><strong>Area:</strong> ${item.area || "-"}</div>` +
        `<div class="spec-item"><strong>Covered:</strong> ${item.coveredArea || "-"}</div>` +
        `<div class="spec-item"><strong>Floors:</strong> ${item.floors || "-"}</div>` +
        `<div class="spec-item"><strong>Shops:</strong> ${item.shops || "-"}</div>` +
        `<div class="spec-item"><strong>Rooms:</strong> ${item.rooms || "-"}</div>` +
        `<div class="spec-item"><strong>Baths:</strong> ${item.baths || "-"}</div>` +
        `<div class="spec-item"><strong>Kitchens:</strong> ${item.kitchens || "-"}</div>` +
        `<div class="spec-item"><strong>Stores:</strong> ${item.stores || "-"}</div>` +
        `<div class="spec-item"><strong>Condition:</strong> ${item.condition || "-"}</div>` +
        `<div class="spec-item"><strong>Finish:</strong> ${item.tilesPlaster || "-"}</div>` +
        `</div>` +
        `<div style="font-size:13px; color:#334155;">${utilHtml}${approachHtml}${notesHtml}</div>` +
        `</div>` +
        `<div>` +
<div class="agent-box"><strong>1st Contact (Public):</strong> <a href="tel:${item.phone1}">${item.phone1}</a></div> +
<div class="locked-box"><strong>Direct Owner 2nd Phone &amp; Exact Address:</strong> Protected +
<button type="button" class="btn-unlock" onclick="unlockOwner('${item.id}', '${item.phone2 || ""}', '${safeAddress}')">Unlock Direct Owner Contact ($10 / Eq. PKR)</button> +
</div> +
</div> +
</div> +
</div>
