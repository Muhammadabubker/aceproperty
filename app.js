import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { initializeFirestore, collection, addDoc, getDocs, doc, getDoc, setDoc, updateDoc, increment, query, orderBy } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { getAuth, RecaptchaVerifier, signInWithPhoneNumber } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyD-Use-VkEP4eXEEFQKtdZnNRdRRjMcldk",
  authDomain: "aceproperty-8a02d.firebaseapp.com",
  databaseURL: "https://aceproperty-8a02d-default-rtdb.firebaseio.com",
  projectId: "aceproperty-8a02d",
  storageBucket: "aceproperty-8a02d.firebasestorage.app",
  messagingSenderId: "195642216443",
  appId: "1:195642216443:web:ce5cfca78fd1c46d01855e",
  measurementId: "G-RDT5E0XYQC"
};

const app = initializeApp(firebaseConfig);
const db = initializeFirestore(app, { experimentalForceLongPolling: true });
const auth = getAuth(app);

let allProperties = [];
let confirmationResult = null;

// 1. Upload Media to Cloudinary (tulzvcya / aceproperty_unsigned)
async function uploadToCloudinary(file) {
  console.log("1. Uploading file to Cloudinary:", file.name);
  const fd = new FormData();
  fd.append("file", file);
  fd.append("upload_preset", "aceproperty_unsigned");
 const res = await fetch("https://api.cloudinary.com/v1_1/tulzvcya/auto/upload", {
    method: "POST",
    body: fd
  });
  const data = await res.json();
  if (!res.ok) {
    console.error("Cloudinary Error:", data);
    throw new Error(data.error ? data.error.message : "Cloudinary upload failed");
  }
  console.log("2. Cloudinary Success URL:", data.secure_url);
  return data.secure_url;
}
// 2. Interactive Map Preview & Current GPS Picker for Seller
window.updateMapPreview = function () {
  const val = document.getElementById("mapUrl")?.value.trim();
  const frame = document.getElementById("seller-map-preview");
  if (val && frame) {
    frame.src = `https://google.com{encodeURIComponent(val)}&t=&z=14&ie=UTF8&iwloc=&output=embed`;
  }
};

window.useMyGPSLocation = function () {
  if (!navigator.geolocation) return alert("GPS not supported on this browser.");
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const coords = `${pos.coords.latitude.toFixed(6)},${pos.coords.longitude.toFixed(6)}`;
      const input = document.getElementById("mapUrl");
      if (input) input.value = coords;
      window.updateMapPreview();
    },
    () => alert("Please allow location access or type your city/sector name.")
  );
};

// 3. Global Visitor Counter
async function updateVisitors() {
  try {
    const ref = doc(db, "settings", "global_stats");
    const snap = await getDoc(ref);
    const count = snap.exists() ? (snap.data().visitors || 1050) + 1 : 1051;
    snap.exists() ? await updateDoc(ref, { visitors: increment(1) }) : await setDoc(ref, { visitors: count });
    const el = document.getElementById("visitor-count");
    if (el) el.innerText = count.toLocaleString();
  } catch (e) { console.warn(e); }
}

// 4. Load Properties From Firestore
window.loadCloudProperties = async function () {
  const grid = document.getElementById("listings-grid");
  if (!grid) return;
  try {
    const q = query(collection(db, "properties"), orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    allProperties = [];
    snap.forEach(d => allProperties.push({ docId: d.id, ...d.data() }));
    renderListings(allProperties);
  } catch (err) {
    grid.innerHTML = `<p style="color:#b91c1c; padding:15px;">Error loading listings: ${err.message}</p>`;
  }
};

// 5. Render Separate Pictures Section + Separate Data Section
window.renderListings = function (list) {
  const grid = document.getElementById("listings-grid");
  if (!grid) return;
  grid.innerHTML = "";

  const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.innerText = val; };
  setTxt("total-count", allProperties.length);
  setTxt("comm-count", allProperties.filter(p => p.category === "Commercial").length);
  setTxt("dom-count", allProperties.filter(p => p.category === "Domestic").length);
  setTxt("ind-count", allProperties.filter(p => p.category === "Industrial").length);

  if (list.length === 0) {
    grid.innerHTML = "<p style='padding:20px; text-align:center;'>No properties listed yet. Add the first property below!</p>";
    return;
  }

  list.forEach(p => {
    const imgs = Array.isArray(p.images) ? p.images : [];
    const unlocked = localStorage.getItem("unlocked_" + p.docId) === "true";
    const mapQuery = encodeURIComponent(p.mapUrl || p.qualities || "Pakistan");

    const galleryHTML = imgs.map((url, idx) =>
      `<a href="${url}" target="_blank"><img src="${url}" alt="Photo ${idx + 1}" style="width:100%; height:130px; object-fit:cover; border-radius:6px; border:1px solid #cbd5e1;"></a>`
    ).join("");

    const contactHTML = unlocked
      ? `<div class="unlocked-box">
           <strong>✅ 2nd Phone (Direct Owner Unlocked):</strong> <a href="tel:${p.ownerPhone}">${p.ownerPhone}</a><br>
           <strong>📍 Exact Address:</strong> ${p.exactAddress}
         </div>`
      : `<div class="locked-box">
           <strong>🔒 2nd Phone (Direct Owner) & Address Hidden</strong><br>
           Pay <b>$10 (or eq. PKR)</b> via JazzCash / EasyPaisa / SadaPay to <b>03006604229</b> or <b>$25 Foreign</b>.<br>
           <button class="btn-unlock" onclick="openUnlockModal('${p.docId}')">Verify Payment & OTP to Unlock Owner No.</button>
         </div>`;

    grid.innerHTML += `
      <div class="prop-card" style="background:#fff; border:1px solid #cbd5e1; border-radius:10px; padding:16px; box-shadow:0 3px 10px rgba(0,0,0,0.06);">
        
        <!-- SECTION A: SEPARATE PICTURES DISPLAY -->
        <div style="margin-bottom:14px;">
          <div style="font-size:12px; font-weight:700; color:#0f2942; margin-bottom:6px; text-transform:uppercase;">
            📸 Actual Property Pictures (${imgs.length}) — Click to Enlarge
          </div>
          <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:6px;">
            ${galleryHTML}
          </div>
          <div style="margin-top:6px; font-size:12px;">
            ${p.mapShotUrl ? `<a href="${p.mapShotUrl}" target="_blank" style="color:#15803d; font-weight:bold; margin-right:10px;">🖼️ Map Screenshot</a>` : ""}
            ${p.videoUrl ? `<a href="${p.videoUrl}" target="_blank" style="color:#d97706; font-weight:bold;">🎥 Watch Video Clip</a>` : ""}
          </div>
        </div>

        <hr style="border:none; border-top:1px solid #e2e8f0; margin:12px 0;">

        <!-- SECTION B: SEPARATE PROPERTY DATA INFORMATION -->
        <div>
          <div style="margin-bottom:6px;">
            <span class="badge badge-role">${p.role}</span>
            <span class="badge">${p.category}</span>
            <span class="badge" style="background:#475569;">${p.road}</span>
            <span class="badge" style="background:#0f766e;">ID: ${p.id}</span>
          </div>
          <div class="prop-price">${p.demand} <small style="font-size:12px; color:#64748b;">(Rent: ${p.rent})</small></div>
          
          <table style="width:100%; font-size:13px; border-collapse:collapse; margin:8px 0;">
            <tr><td style="padding:4px 0; color:#64748b; width:38%;"><strong>Location / Qualities:</strong></td><td>${p.qualities}</td></tr>
            <tr><td style="padding:4px 0; color:#64748b;"><strong>Total / Covered Area:</strong></td><td>${p.area} / ${p.coveredArea}</td></tr>
            <tr><td style="padding:4px 0; color:#64748b;"><strong>Floors & Shops:</strong></td><td>${p.floorsShops}</td></tr>
            <tr><td style="padding:4px 0; color:#64748b;"><strong>Rooms, Baths, Kitchen:</strong></td><td>${p.roomsBaths}</td></tr>
            <tr><td style="padding:4px 0; color:#64748b;"><strong>Condition & Finish:</strong></td><td>${p.condition} • ${p.finish}</td></tr>
            <tr><td style="padding:4px 0; color:#64748b;"><strong>Utilities:</strong></td><td>${p.utilities}</td></tr>
            <tr><td style="padding:4px 0; color:#64748b;"><strong>Approach & Plan:</strong></td><td>${p.approach} | ${p.installments}</td></tr>
          </table>

          <iframe style="width:100%; height:130px; border:1px solid #cbd5e1; border-radius:6px; margin:6px 0;" loading="lazy" src="https://google.com{mapQuery}&t=&z=13&ie=UTF8&iwloc=&output=embed"></iframe>

          <div class="agent-box"><strong>📞 1st Phone (Agent/Ref):</strong> ${p.agentPhone}</div>
          ${contactHTML}
        </div>
      </div>`;
  });
};
// Initialize Clickable Seller Map Picker (Leaflet)
let sellerMap, sellerMarker;
window.addEventListener("DOMContentLoaded", () => {
  const mapDiv = document.getElementById("seller-map-picker");
  if (mapDiv && typeof L !== "undefined") {
    sellerMap = L.map("seller-map-picker").setView([31.4504, 73.1350], 12); // Faisalabad default
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap"
    }).addTo(sellerMap);
    sellerMarker = L.marker([31.4504, 73.1350], { draggable: true }).addTo(sellerMap);

    const setCoords = (lat, lng) => {
      const val = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
      const input = document.getElementById("mapUrl");
      if (input) input.value = val;
    };

    sellerMap.on("click", (e) => {
      sellerMarker.setLatLng(e.latlng);
      setCoords(e.latlng.lat, e.latlng.lng);
    });
    sellerMarker.on("dragend", () => {
      const pos = sellerMarker.getLatLng();
      setCoords(pos.lat, pos.lng);
    });
  }
});

window.useMyGPSLocation = function () {
  if (!navigator.geolocation) return alert("GPS not supported on this browser.");
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude, longitude } = pos.coords;
      const input = document.getElementById("mapUrl");
      if (input) input.value = `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
      if (sellerMap && sellerMarker) {
        sellerMap.setView([latitude, longitude], 15);
        sellerMarker.setLatLng([latitude, longitude]);
      }
    },
    () => alert("Please allow location access or click directly on the map.")
  );
};

// Switch Main Photo When Thumbnail Clicked
window.switchMainPhoto = function (cardIdx, imgUrl, thumbEl) {
  const mainImg = document.getElementById(`main-photo-${cardIdx}`);
  if (mainImg) mainImg.src = imgUrl;
  thumbEl.parentElement.querySelectorAll(".thumb-img").forEach(t => t.classList.remove("active"));
  thumbEl.classList.add("active");
};

// 5. Render Separate Pictures (Left) + Separate Data Info (Right)
window.renderListings = function (list) {
  const grid = document.getElementById("listings-grid");
  if (!grid) return;
  grid.innerHTML = "";

  const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.innerText = val; };
  setTxt("total-count", allProperties.length);
  setTxt("comm-count", allProperties.filter(p => p.category === "Commercial").length);
  setTxt("dom-count", allProperties.filter(p => p.category === "Domestic").length);
  setTxt("ind-count", allProperties.filter(p => p.category === "Industrial").length);

  if (list.length === 0) {
    grid.innerHTML = "<p style='padding:20px; text-align:center;'>No properties found. Add the first property below!</p>";
    return;
  }

  list.forEach((p, idx) => {
    const imgs = Array.isArray(p.images) ? p.images : [];
    const unlocked = localStorage.getItem("unlocked_" + p.docId) === "true";
    const mapQuery = encodeURIComponent(p.mapUrl || p.qualities || "Faisalabad, Pakistan");

    const thumbsHTML = imgs.map((url, i) =>
      `<img src="${url}" class="thumb-img ${i === 0 ? "active" : ""}" onclick="switchMainPhoto(${idx}, '${url}', this)" alt="Photo ${i + 1}">`
    ).join("");

    const contactHTML = unlocked
      ? `<div class="unlocked-box">
           <strong>✅ 2nd Phone (Direct Owner):</strong> <a href="tel:${p.ownerPhone}">${p.ownerPhone}</a><br>
           <strong>📍 Exact Address:</strong> ${p.exactAddress}
         </div>`
      : `<div class="locked-box">
           <strong>🔒 2nd Phone (Direct Owner) & Exact Address Hidden</strong><br>
           Pay <b>$10 (or eq. PKR)</b> via JazzCash / EasyPaisa / SadaPay to <b>03006604229</b> or <b>$25 Foreign</b>.<br>
           <button class="btn-unlock" onclick="openUnlockModal('${p.docId}')">Verify Payment & OTP to Unlock Owner No.</button>
         </div>`;

    grid.innerHTML += `
      <div class="prop-card">
        <!-- LEFT PANEL: SEPARATE PICTURES & MEDIA -->
        <div class="media-panel">
          <div>
            <img id="main-photo-${idx}" src="${imgs || ""}" class="main-photo" alt="Property Photo">
            <div class="thumb-row">${thumbsHTML}</div>
          </div>
          <div class="media-links">
            <a class="media-pill" href="https://google.com{mapQuery}" target="_blank">🗺️ Open Google Map</a>
            ${p.mapShotUrl ? `<a class="media-pill" href="${p.mapShotUrl}" target="_blank">🖼️ Map Screenshot</a>` : ""}
            ${p.videoUrl ? `<a class="media-pill" href="${p.videoUrl}" target="_blank">🎥 Video Clip</a>` : ""}
          </div>
        </div>

        <!-- RIGHT PANEL: SEPARATE DATA INFORMATION -->
        <div class="data-panel">
          <div>
            <div>
              <span class="badge badge-role">${p.role}</span>
              <span class="badge">${p.category}</span>
              <span class="badge" style="background:#475569;">${p.road}</span>
              <span class="badge" style="background:#0f766e;">${p.id}</span>
            </div>
            <div class="prop-price">${p.demand} <small style="font-size:13px; color:#64748b;">(Rent: ${p.rent})</small></div>

            <div class="specs-grid">
              <div class="spec-item"><strong>Location:</strong> ${p.qualities}</div>
              <div class="spec-item"><strong>Area:</strong> ${p.area} (Cov: ${p.coveredArea})</div>
              <div class="spec-item"><strong>Floors/Shops:</strong> ${p.floorsShops}</div>
              <div class="spec-item"><strong>Rooms/Baths:</strong> ${p.roomsBaths}</div>
              <div class="spec-item"><strong>Condition:</strong> ${p.condition} (${p.finish})</div>
              <div class="spec-item"><strong>Utilities:</strong> ${p.utilities}</div>
              <div class="spec-item"><strong>Approach:</strong> ${p.approach}</div>
              <div class="spec-item"><strong>Installments:</strong> ${p.installments}</div>
            </div>
          </div>

          <div>
            <div class="agent-box"><strong>📞 1st Phone (Agent / Reference):</strong> ${p.agentPhone}</div>
            ${contactHTML}
          </div>
        </div>
      </div>`;
  });
};

// 6. Save New Property & Media
window.handleFormSubmit = async function (e) {
  e.preventDefault();
  const picFiles = document.getElementById("pictures")?.files;
  if (!picFiles || picFiles.length < 3) return alert("Select at least 3 actual pictures.");

  const btn = e.target.querySelector("button[type='submit']");
  btn.disabled = true;
  btn.innerText = "Uploading Pictures & Saving... Please Wait";

  try {
    const imageUrls = [];
    for (let i = 0; i < picFiles.length; i++) {
      imageUrls.push(await uploadToCloudinary(picFiles[i]));
    }

    const mapFile = document.getElementById("mapScreenshot")?.files;
    const mapShotUrl = mapFile ? await uploadToCloudinary(mapFile) : "";

    const vidFile = document.getElementById("videoClip")?.files;
    const videoUrl = vidFile ? await uploadToCloudinary(vidFile) : "";

    const utilities = Array.from(document.querySelectorAll(".util-chk:checked")).map(c => c.value).join(", ");

    await addDoc(collection(db, "properties"), {
      id: "ACE-" + Math.floor(1000 + Math.random() * 9000),
      role: document.getElementById("role").value,
      category: document.getElementById("category").value,
      road: document.getElementById("road").value,
      demand: document.getElementById("demand").value,
      rent: document.getElementById("rent").value || "N/A",
      installments: document.getElementById("installments").value || "Cash Only",
      area: document.getElementById("area").value,
      coveredArea: document.getElementById("coveredArea").value || "N/A",
      condition: document.getElementById("condition").value,
      floorsShops: document.getElementById("floorsShops").value || "N/A",
      roomsBaths: document.getElementById("roomsBaths").value || "N/A",
      finish: document.getElementById("finish").value,
      approach: document.getElementById("approach").value || "N/A",
      qualities: document.getElementById("qualities").value,
      utilities: utilities || "Standard",
      mapUrl: document.getElementById("mapUrl").value,
      images: imageUrls,
      mapShotUrl: mapShotUrl,
      videoUrl: videoUrl,
      agentPhone: document.getElementById("agentPhone").value,
      ownerPhone: document.getElementById("ownerPhone").value,
      exactAddress: document.getElementById("exactAddress").value,
      createdAt: Date.now()
    });

    alert("Property published globally!");
    document.getElementById("property-form").reset();
    await loadCloudProperties();
  } catch (err) {
    alert("Error: " + err.message);
  } finally {
    btn.disabled = false;
    btn.innerText = "🚀 Publish Property Globally on ACE PROPERTY";
  }
};

window.filterProps = function (cat, btn) {
  document.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
  if (btn) btn.classList.add("active");
  renderListings(cat === "All" ? allProperties : allProperties.filter(p => p.category === cat));
};

window.searchProps = function () {
  const q = (document.getElementById("search-box")?.value || "").toLowerCase();
  renderListings(allProperties.filter(p => JSON.stringify(p).toLowerCase().includes(q)));
};

window.openUnlockModal = function (docId) {
  document.getElementById("selected-prop-id").value = docId;
  document.getElementById("unlock-modal").style.display = "flex";
  if (!window.recaptchaVerifier) {
    window.recaptchaVerifier = new RecaptchaVerifier(auth, "recaptcha-container", { size: "normal" });
  }
};

window.closeModal = function () {
  document.getElementById("unlock-modal").style.display = "none";
};

window.sendFirebaseOTP = async function () {
  const tid = document.getElementById("trx-id").value.trim();
  const phone = document.getElementById("viewer-phone").value.trim();
// 6. Save New Property & Media
window.handleFormSubmit = async function (e) {
  e.preventDefault();
  const picFiles = document.getElementById("pictures")?.files;
  if (!picFiles || picFiles.length < 3) return alert("Select at least 3 actual pictures.");

  const btn = e.target.querySelector("button[type='submit']");
  btn.disabled = true;
  btn.innerText = "Uploading Pictures & Saving... Please Wait";

  try {
    const imageUrls = [];
    for (let i = 0; i < picFiles.length; i++) {
      imageUrls.push(await uploadToCloudinary(picFiles[i]));
    }

    const mapFile = document.getElementById("mapScreenshot")?.files[0];
    const mapShotUrl = mapFile ? await uploadToCloudinary(mapFile) : "";

    const vidFile = document.getElementById("videoClip")?.files[0];
    const videoUrl = vidFile ? await uploadToCloudinary(vidFile) : "";

    const utilities = Array.from(document.querySelectorAll(".util-chk:checked")).map(c => c.value).join(", ");

    await addDoc(collection(db, "properties"), {
      id: "ACE-" + Math.floor(1000 + Math.random() * 9000),
      role: document.getElementById("role").value,
      category: document.getElementById("category").value,
      road: document.getElementById("road").value,
      demand: document.getElementById("demand").value,
      rent: document.getElementById("rent").value || "N/A",
      installments: document.getElementById("installments").value || "Cash Only",
      area: document.getElementById("area").value,
      coveredArea: document.getElementById("coveredArea").value || "N/A",
      condition: document.getElementById("condition").value,
      floorsShops: document.getElementById("floorsShops").value || "N/A",
      roomsBaths: document.getElementById("roomsBaths").value || "N/A",
      finish: document.getElementById("finish").value,
      approach: document.getElementById("approach").value || "N/A",
      qualities: document.getElementById("qualities").value,
      utilities: utilities || "Standard",
      mapUrl: document.getElementById("mapUrl").value,
      images: imageUrls,
      mapShotUrl: mapShotUrl,
      videoUrl: videoUrl,
      agentPhone: document.getElementById("agentPhone").value,
      ownerPhone: document.getElementById("ownerPhone").value,
      exactAddress: document.getElementById("exactAddress").value,
      createdAt: Date.now()
    });
    alert("Property published globally!");
    document.getElementById("property-form").reset();
    await loadCloudProperties();
  } catch (err) {
    alert("Error: " + err.message);
  } finally {
    btn.disabled = false;
    btn.innerText = "Publish Property Globally on ACE PROPERTY";
  }
};

window.filterProps = function (cat, btn) {
  document.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
  if (btn) btn.classList.add("active");
  renderListings(cat === "All" ? allProperties : allProperties.filter(p => p.category === cat));
};

window.openUnlockModal = function (docId) {
  document.getElementById("selected-prop-id").value = docId;
  document.getElementById("unlock-modal").style.display = "flex";
  if (!window.recaptchaVerifier) {
    window.recaptchaVerifier = new RecaptchaVerifier(auth, "recaptcha-container", { size: "normal" });
  }
};

window.closeModal = function () {
  document.getElementById("unlock-modal").style.display = "none";
};

window.sendFirebaseOTP = async function () {
  const tid = document.getElementById("trx-id").value.trim();
  const phone = document.getElementById("viewer-phone").value.trim();
  if (!tid || !phone.startsWith("+")) return alert("Enter Payment TID and phone with + country code.");
  try {
    confirmationResult = await signInWithPhoneNumber(auth, phone, window.recaptchaVerifier);
    document.getElementById("otp-verify-section").style.display = "block";
    alert("OTP sent to " + phone);
  } catch (err) {
    alert("OTP Error: " + err.message);
  }
};

window.verifyOTPAndUnlock = async function () {
  const code = document.getElementById("otp-code").value.trim();
  const docId = document.getElementById("selected-prop-id").value;
  try {
    await confirmationResult.confirm(code);
    await addDoc(collection(db, "payment_verifications"), {
      propertyDocId: docId,
      transactionId: document.getElementById("trx-id").value.trim(),
      viewerPhone: document.getElementById("viewer-phone").value.trim(),
      timestamp: Date.now()
    });
    localStorage.setItem("unlocked_" + docId, "true");
    closeModal();
    renderListings(allProperties);
    alert("OTP Verified! Owner number unlocked.");
  } catch (err) {
    alert("Invalid OTP code.");
  }
};

updateVisitors();
loadCloudProperties();

