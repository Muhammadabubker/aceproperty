import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { initializeFirestore, collection, addDoc, getDocs, doc, getDoc, setDoc, updateDoc, increment, query, orderBy } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { getAuth, RecaptchaVerifier, signInWithPhoneNumber } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyD-Use-VkEP4eXEEFQKtdZnNRdRRjMcldk",
  authDomain: "://firebaseapp.com",
  databaseURL: "https://firebaseio.com",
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
let sellerMap = null;
let sellerMarker = null;

async function uploadToCloudinary(file) {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("upload_preset", "aceproperty_unsigned");
  const res = await fetch("https://api.cloudinary.com/v1_1/tulzvcya/auto/upload", { method: "POST", body: fd });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ? data.error.message : "Cloudinary upload failed");
  return data.secure_url;
}

function initSellerMap() {
  const mapDiv = document.getElementById("seller-map-picker");
  if (!mapDiv || typeof L === "undefined" || sellerMap) return;
  sellerMap = L.map("seller-map-picker").setView([31.4504, 73.1350], 12);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "&copy; OpenStreetMap" }).addTo(sellerMap);
  sellerMarker = L.marker([31.4504, 73.1350], { draggable: true }).addTo(sellerMap);

  const updateInput = (lat, lng) => {
    const input = document.getElementById("mapUrl");
    if (input) input.value = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
  };
  sellerMap.on("click", (e) => { sellerMarker.setLatLng(e.latlng); updateInput(e.latlng.lat, e.latlng.lng); });
  sellerMarker.on("dragend", () => { const p = sellerMarker.getLatLng(); updateInput(p.lat, p.lng); });
}

window.useMyGPSLocation = function () {
  if (!navigator.geolocation) return alert("GPS not supported.");
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude, longitude } = pos.coords;
      const input = document.getElementById("mapUrl");
      if (input) input.value = `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
      if (sellerMap && sellerMarker) { sellerMap.setView([latitude, longitude], 15); sellerMarker.setLatLng([latitude, longitude]); }
    },
    () => alert("Allow location permission or click on the map.")
  );
};

window.switchMainPhoto = function (idx, url, el) {
  const main = document.getElementById("main-photo-" + idx);
  if (main) main.src = url;
  el.parentElement.querySelectorAll(".thumb-img").forEach(t => t.classList.remove("active"));
  el.classList.add("active");
};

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
    grid.innerHTML = `<p style="color:#b91c1c; padding:15px;">Error: ${err.message}</p>`;
  }
};

window.renderListings = function (list) {
  const grid = document.getElementById("listings-grid");
  if (!grid) return;
  grid.innerHTML = "";

  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.innerText = v; };
  setTxt("total-count", allProperties.length);
  setTxt("comm-count", allProperties.filter(p => p.category === "Commercial").length);
  setTxt("dom-count", allProperties.filter(p => p.category === "Domestic").length);
  setTxt("ind-count", allProperties.filter(p => p.category === "Industrial").length);

  if (list.length === 0) {
    grid.innerHTML = "<p style='padding:20px; text-align:center;'>No properties listed yet. Post the first one below!</p>";
    return;
  }

  list.forEach((p, idx) => {
    const imgs = Array.isArray(p.images) ? p.images : [];
    const unlocked = localStorage.getItem("unlocked_" + p.docId) === "true";
    const mapQuery = encodeURIComponent(p.mapUrl || p.qualities || "Faisalabad");

    const thumbs = imgs.map((u, i) => `<img src="${u}" class="thumb-img ${i === 0 ? "active" : ""}" onclick="switchMainPhoto(${idx}, '${u}', this)" alt="Photo">`).join("");
    const contact = unlocked
      ? `<div class="unlocked-box"><strong>✅ 2nd Phone (Direct Owner):</strong> <a href="tel:${p.ownerPhone}">${p.ownerPhone}</a><br><strong>📍 Exact Address:</strong> ${p.exactAddress}</div>`
      : `<div class="locked-box"><strong>🔒 2nd Phone (Direct Owner) & Address Hidden</strong><br>Pay <b>$10 (or eq. PKR)</b> via JazzCash / EasyPaisa / SadaPay to <b>03006604229</b> or <b>$25 Foreign</b>.<br><button class="btn-unlock" onclick="openUnlockModal('${p.docId}')">Verify Payment & OTP to Unlock Owner No.</button></div>`;

    grid.innerHTML += `
      <div class="prop-card">
        <div class="media-panel">
          <div>
            <img id="main-photo-${idx}" src="${imgs[0] || ""}" class="main-photo" alt="Property">
            <div class="thumb-row">${thumbs}</div>
          </div>
          <div class="media-links">
            <a class="media-pill" href="https://google.com{mapQuery}" target="_blank">🗺️ Google Map</a>
            ${p.mapShotUrl ? `<a class="media-pill" href="${p.mapShotUrl}" target="_blank">🖼️ Map Screen</a>` : ""}
            ${p.videoUrl ? `<a class="media-pill" href="${p.videoUrl}" target="_blank">🎥 Video</a>` : ""}
          </div>
        </div>
        <div class="data-panel">
          <div>
            <div><span class="badge badge-role">${p.role}</span> <span class="badge">${p.category}</span> <span class="badge" style="background:#475569;">${p.road}</span> <span class="badge" style="background:#0f766e;">${p.id}</span></div>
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
            <div class="agent-box"><strong>📞 1st Phone (Agent/Ref):</strong> ${p.agentPhone}</div>
            ${contact}
          </div>
        </div>
      </div>`;
  });
};

window.handleFormSubmit = async function (e) {
  e.preventDefault();
  const picFiles = document.getElementById("pictures")?.files;
  if (!picFiles || picFiles.length < 3) return alert("Select at least 3 actual pictures.");
  const btn = e.target.querySelector("button[type='submit']");
  btn.disabled = true;
  btn.innerText = "Uploading & Saving...";

  try {
    const imageUrls = [];
    for (let i = 0; i < picFiles.length; i++) imageUrls.push(await uploadToCloudinary(picFiles[i]));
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

