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
    picInputs.forEach((input) => {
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
        if (mapCoordsInput) mapCoordsInput.value = lat + ", " + lng;
        liveGoogleMap.src = MAPS_BASE + lat + "," + lng + "&t=&z=16&ie=UTF8&iwloc=&output=embed";
        detectLocationBtn.textContent = "Location Updated";
      },
      () => {
        alert("Unable to retrieve your location. Please allow location access or enter the address manually.");
        detectLocationBtn.textContent = "Use My Live GPS Location";
      }
    );
  });
}

async function uploadToCloudinary(file, resourceType) {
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
      listingsGrid.textContent = "Error loading properties: " + error.message;
    }
  }
);

function updateCounters() {
  const totalEl = document.getElementById("total-count");
  const commEl = document.getElementById("comm-count");
  const domEl = document.getElementById("dom-count");
  const indEl = document.getElementById("ind-count");

  if (totalEl) totalEl.textContent = allListings.length;
  if (commEl) commEl.textContent = allListings.filter((p) => p.category === "Commercial").length;
  if (domEl) domEl.textContent = allListings.filter((p) => p.category === "Domestic").length;
  if (indEl) indEl.textContent = allListings.filter((p) => p.category === "Industrial").length;
}

function makeEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

function renderProperties() {
  if (!listingsGrid) return;
  listingsGrid.innerHTML = "";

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
    listingsGrid.appendChild(makeEl("p", "", "No properties found matching your filter. Post a property below!"));
    return;
  }

  filtered.forEach((item) => {
    const card = makeEl("div", "prop-card");

    // Left Media Panel
    const mediaPanel = makeEl("div", "media-panel");
    const mediaTop = makeEl("div");
    const photos = Array.isArray(item.photos) ? item.photos : [];
    const placeholderImg = "https://" + "placehold." + "co/600x400?text=ACE+PROPERTY";
    const mainImg = makeEl("img", "main-photo");
    mainImg.src = photos.length > 0 ? photos[0] : placeholderImg;
    mainImg.alt = "Property Photo";
    mediaTop.appendChild(mainImg);

    const thumbRow = makeEl("div", "thumb-row");
    photos.forEach((src, idx) => {
      const thumb = makeEl("img", "thumb-img");
      thumb.src = src;
      thumb.alt = "Photo " + (idx + 1);
      thumb.addEventListener("click", () => {
        mainImg.src = src;
      });
      thumbRow.appendChild(thumb);
    });
    mediaTop.appendChild(thumbRow);
    mediaPanel.appendChild(mediaTop);

    const mediaLinks = makeEl("div", "media-links");
    if (item.videoUrl) {
      const vidLink = makeEl("a", "media-pill", "Watch Video Clip");
      vidLink.href = item.videoUrl;
      vidLink.target = "_blank";
      mediaLinks.appendChild(vidLink);
    }
    const mapLink = makeEl("a", "media-pill", "Open Google Map");
    mapLink.href = MAPS_BASE + encodeURIComponent(item.coordinates || item.address || "Faisalabad");
    mapLink.target = "_blank";
    mediaLinks.appendChild(mapLink);
    mediaPanel.appendChild(mediaLinks);

    // Right Data Panel
    const dataPanel = makeEl("div", "data-panel");
    const dataTop = makeEl("div");

    const badgeRow = makeEl("div");
    badgeRow.appendChild(makeEl("span", "badge badge-role", item.role || ""));
    badgeRow.appendChild(makeEl("span", "badge", item.category || ""));
    badgeRow.appendChild(makeEl("span", "badge", item.road || ""));
    if (item.installments && item.installments.startsWith("Yes")) {
      badgeRow.appendChild(makeEl("span", "badge badge-inst", "Installments: " + (item.installmentPlan || "Yes")));
    }
    dataTop.appendChild(badgeRow);

    dataTop.appendChild(makeEl("div", "prop-price", "Demand: " + (item.demand || "")));

    const specsGrid = makeEl("div", "specs-grid");
    const specs = [
      ["Area", item.area],
      ["Covered", item.coveredArea],
      ["Floors", item.floors],
      ["Shops", item.shops],
      ["Rooms", item.rooms],
      ["Baths", item.baths],
      ["Kitchens", item.kitchens],
      ["Stores", item.stores],
      ["Condition", item.condition],
      ["Finish", item.tilesPlaster]
    ];
    specs.forEach(([label, val]) => {
      const specItem = makeEl("div", "spec-item");
      const strong = makeEl("strong", "", label + ": ");
      specItem.appendChild(strong);
      specItem.appendChild(document.createTextNode(val || "-"));
      specsGrid.appendChild(specItem);
    });
    dataTop.appendChild(specsGrid);

    const extraBox = makeEl("div");
    extraBox.style.fontSize = "13px";
    extraBox.style.color = "#334155";
    if (Array.isArray(item.qualities) && item.qualities.length > 0) {
