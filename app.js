import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { initializeFirestore, collection, addDoc, getDocs, doc, getDoc, setDoc, updateDoc, increment, query, orderBy } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { getAuth, GoogleAuthProvider, signInWithPopup } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyD-Use-VkEP4eXEEFQKtdZnNRdRRjMcldk",
  authDomain: "aceproperty-8a02d.firebaseapp.com",
  databaseURL: "firebaseio.com",
  projectId: "aceproperty-8a02d",
  storageBucket: "aceproperty-8a02d.firebasestorage.app",
  messagingSenderId: "195642216443",
  appId: "1:195642216443:web:ce5cfca78fd1c46d01855e",
  measurementId: "G-RDT5E0XYQC"
};
document.addEventListener("DOMContentLoaded", () => {
  // ==========================================
  // 1. ENTER YOUR CLOUDINARY & FIREBASE KEYS
  // ==========================================
  const CLOUDINARY_CLOUD_NAME = "tulzvcya";
  const CLOUDINARY_UPLOAD_PRESET = "https://api.cloudinary.com/v1_1/tulzvcya/auto/upload";

  const firebaseConfig = {
    apiKey: "YOUR_FIREBASE_API_KEY",
    authDomain: "YOUR_PROJECT_https://firebaseapp.com",
    projectId: "YOUR_PROJECT_ID",
    storageBucket: "YOUR_PROJECT_https://appspot.com",
    messagingSenderId: "YOUR_SENDER_ID",
    appId: "YOUR_APP_ID"
  };

  // Initialize Firebase & Firestore
  firebase.initializeApp(firebaseConfig);
  const db = firebase.firestore();

  // ==========================================
  // 2. DOM ELEMENTS & MAP SETUP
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
  const publishBtn = propertyForm ? propertyForm.querySelector(".btn-publish") : null;

  const propertiesGrid = document.getElementById("propertiesGrid");
  const filterRole = document.getElementById("filterRole");
  const filterCategory = document.getElementById("filterCategory");
  const filterSearch = document.getElementById("filterSearch");

  let allListings = [];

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
        const query = encodeURIComponent(addressInput.value.trim());
        if (query) {
          liveGoogleMap.src = MAPS_BASE + query + MAPS_PARAMS;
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
  // 3. CLOUDINARY UPLOAD HELPER (IMAGES & VIDEO)
  // ==========================================
  async function uploadToCloudinary(file, resourceType = "image") {
    if (!file) return null;
    const url = `https://cloudinary.com{CLOUDINARY_CLOUD_NAME}/${resourceType}/upload`;
    const formData = new FormData();
    formData.append("file", file);
    formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);

    const response = await fetch(url, {
      method: "POST",
      body: formData
    });

    if (!response.ok) {
      throw new Error("Cloudinary upload failed");
    }
    const data = await response.json();
    return data.secure_url;
  }

  // ==========================================
  // 4. LOAD & RENDER FROM FIRESTORE IN REAL TIME
  // ==========================================
  db.collection("properties")
    .orderBy("createdAt", "desc")
    .onSnapshot(
      (snapshot) => {
        allListings = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data()
        }));
        renderProperties();
      },
      (error) => {
        console.error("Firestore read error:", error);
        if (propertiesGrid) {
          propertiesGrid.innerHTML = "<p>Unable to load properties. Check your Firebase config and rules.</p>";
        }
      }
    );

  function renderProperties() {
    if (!propertiesGrid) return;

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
        (item.road && item.road.toLowerCase().includes(searchVal));
      return matchRole && matchCat && matchSearch;
    });

    if (filtered.length === 0) {
      propertiesGrid.innerHTML = "<p>No properties found matching your filter.</p>";
      return;
    }

    propertiesGrid.innerHTML = filtered
      .map((item) => {
        const photosHtml =
          item.photos && item.photos.length
            ? `<div class="card-media">${item.photos
                .map((src) => `<a href="${src}" target="_blank"><img src="${src}" alt="Property photo"></a>`)
                .join("")}</div>`
            : "";

        const videoHtml = item.videoUrl
          ? `<div style="padding: 8px 15px 0;"><video src="${item.videoUrl}" controls style="width:100%; max-height:180px; border-radius:6px;"></video></div>`
          : "";

        const mapQuery = encodeURIComponent(item.coordinates || item.address || "Faisalabad");
        const mapLink = MAPS_BASE + mapQuery;

        const detailsList = [
          item.area ? `Area: ${item.area}` : "",
          item.coveredArea ? `Covered: ${item.coveredArea}` : "",
          item.floors ? `Floors: ${item.floors}` : "",
          item.shops ? `Shops: ${item.shops}` : "",
          item.rooms ? `Rooms: ${item.rooms}` : "",
          item.baths ? `Baths: ${item.baths}` : "",
          item.kitchens ? `Kitchens: ${item.kitchens}` : "",
          item.stores ? `Stores: ${item.stores}` : ""
        ]
          .filter(Boolean)
          .join(" • ");

        return `
          <div class="property-card">
            ${photosHtml}
            ${videoHtml}
            <div class="card-body">
              <div class="badges">
                <span class="badge">${item.role}</span>
                <span class="badge">${item.category}</span>
                <span class="badge">${item.road}</span>
                ${
                  item.installments && item.installments.startsWith("Yes")
                    ? `<span class="badge installment">Installments: ${item.installmentPlan || "Available"}</span>`
                    : ""
                }
              </div>
              <div class="card-price">Demand: ${item.demand}</div>
              <div><strong>Address:</strong> ${item.address}</div>
              <div class="card-specs">${detailsList}</div>
              <div class="card-specs">
                <strong>Condition:</strong> ${item.condition} (${item.tilesPlaster || ""})<br>
                ${item.qualities && item.qualities.length ? `<strong>Utilities:</strong> ${item.qualities.join(", ")}<br>` : ""}
                ${item.approach ? `<strong>Approach:</strong> ${item.approach}<br>` : ""}
                ${item.extraQualities ? `<strong>Notes:</strong> ${item.extraQualities}` : ""}
              </div>
            </div>
            <div class="card-actions">
              <a href="tel:${item.phone1}" class="btn-call">📞 ${item.phone1}</a>
              ${item.phone2 ? `<a href="tel:${item.phone2}" class="btn-call">📞 ${item.phone2}</a>` : ""}
              <a href="${mapLink}" target="_blank" class="btn-map">📍 Map</a>
              <button type="button" class="btn-delete" onclick="deleteProperty('${item.id}')">Delete</button>
            </div>
          </div>
        `;
      })
      .join("");
  }

  // Delete Property from Firestore
  window.deleteProperty = async function (docId) {
    if (!confirm("Delete this property listing from the database?")) return;
    try {
      await db.collection("properties").doc(docId).delete();
    } catch (err) {
      alert("Error deleting property: " + err.message);
    }
  };

