import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { initializeFirestore, collection, addDoc, getDocs, doc, getDoc, setDoc, updateDoc, increment, query, orderBy } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
//import { getAuth, RecaptchaVerifier, signInWithPhoneNumber } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getAuth, sendSignInLinkToEmail, isSignInWithEmailLink, signInWithEmailLink } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";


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

let allProperties = [], confirmationResult = null, sellerMap = null, sellerMarker = null;

async function uploadToCloudinary(file) {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("upload_preset", "aceproperty_unsigned");
  const res = await fetch("https://api.cloudinary.com/v1_1/tulzvcya/auto/upload", { method: "POST", body: fd });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || "Cloudinary upload failed");
  return data.secure_url;
}

function initSellerMap() {
  const el = document.getElementById("seller-map-picker");
  if (!el || typeof L === "undefined" || sellerMap) return;
  sellerMap = L.map("seller-map-picker").setView([31.4504, 73.1350], 12);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png").addTo(sellerMap);
  sellerMarker = L.marker([31.4504, 73.1350], { draggable: true }).addTo(sellerMap);
  const setVal = (la, ln) => { const i = document.getElementById("mapUrl"); if (i) i.value = `${la.toFixed(6)}, ${ln.toFixed(6)}`; };
  sellerMap.on("click", e => { sellerMarker.setLatLng(e.latlng); setVal(e.latlng.lat, e.latlng.lng); });
  sellerMarker.on("dragend", () => { const p = sellerMarker.getLatLng(); setVal(p.lat, p.lng); });
}

window.useMyGPSLocation = () => {
  navigator.geolocation?.getCurrentPosition(pos => {
    const { latitude: la, longitude: ln } = pos.coords;
    document.getElementById("mapUrl").value = `${la.toFixed(6)}, ${ln.toFixed(6)}`;
    if (sellerMap) { sellerMap.setView([la, ln], 15); sellerMarker.setLatLng([la, ln]); }
  }, () => alert("Allow GPS or click on the map."));
};

window.switchMainPhoto = (idx, url, el) => {
  document.getElementById("main-photo-" + idx).src = url;
  el.parentElement.querySelectorAll(".thumb-img").forEach(t => t.classList.remove("active"));
  el.classList.add("active");
};

async function updateVisitors() {
  try {
    const ref = doc(db, "settings", "global_stats"), snap = await getDoc(ref);
    const c = snap.exists() ? (snap.data().visitors || 1050) + 1 : 1051;
    snap.exists() ? await updateDoc(ref, { visitors: increment(1) }) : await setDoc(ref, { visitors: c });
    document.getElementById("visitor-count").innerText = c.toLocaleString();
  } catch (e) {}
}

window.loadCloudProperties = async function () {
  const grid = document.getElementById("listings-grid");
  if (!grid) return;
  grid.innerHTML = "<p style='padding:15px; text-align:center;'>Loading global properties...</p>";
  try {
    const snap = await getDocs(collection(db, "properties"));
    allProperties = snap.docs
      .map(d => ({ docId: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    renderListings(allProperties);
  } catch (err) {
    grid.innerHTML = `<p style="color:#b91c1c; padding:15px;">Error loading properties: ${err.message}</p>`;
  }
};

window.renderListings = (list) => {
  const grid = document.getElementById("listings-grid");
  if (!grid) return;
  grid.innerHTML = "";
  const s = (id, v) => { const e = document.getElementById(id); if (e) e.innerText = v; };
  s("total-count", allProperties.length);
  s("comm-count", allProperties.filter(p => p.category === "Commercial").length);
  s("dom-count", allProperties.filter(p => p.category === "Domestic").length);
  s("ind-count", allProperties.filter(p => p.category === "Industrial").length);

  list.forEach((p, idx) => {
    const imgs = p.images || [], unl = localStorage.getItem("unlocked_" + p.docId) === "true";
    const mq = encodeURIComponent(p.mapUrl || p.qualities || "Faisalabad");
    const thumbs = imgs.map((u, i) => `<img src="${u}" class="thumb-img ${i === 0 ? "active" : ""}" onclick="switchMainPhoto(${idx},'${u}',this)">`).join("");
    const contact = unl
      ? `<div class="unlocked-box"><strong>✅ Owner:</strong> <a href="tel:${p.ownerPhone}">${p.ownerPhone}</a><br><strong>📍 Address:</strong> ${p.exactAddress}</div>`
      : `<div class="locked-box"><strong>🔒 Owner No. & Address Hidden</strong> (Pay $10 / PKR to <b>03006604229</b> or $25 Foreign)<br><button class="btn-unlock" onclick="openUnlockModal('${p.docId}')">Verify Payment & OTP</button></div>`;
    grid.innerHTML += `<div class="prop-card"><div class="media-panel"><div><img id="main-photo-${idx}" src="${imgs[0] || ""}" class="main-photo"><div class="thumb-row">${thumbs}</div></div><div class="media-links"><a class="media-pill" href="https://google.com{mq}" target="_blank">🗺️ Map</a>${p.mapShotUrl ? `<a class="media-pill" href="${p.mapShotUrl}" target="_blank">🖼️ Map Screen</a>` : ""}${p.videoUrl ? `<a class="media-pill" href="${p.videoUrl}" target="_blank">🎥 Video</a>` : ""}</div></div><div class="data-panel"><div><div><span class="badge badge-role">${p.role}</span> <span class="badge">${p.category}</span> <span class="badge">${p.road}</span> <span class="badge">${p.id}</span></div><div class="prop-price">${p.demand} <small>(Rent: ${p.rent})</small></div><div class="specs-grid"><div class="spec-item"><strong>Location:</strong> ${p.qualities}</div><div class="spec-item"><strong>Area:</strong> ${p.area} (${p.coveredArea})</div><div class="spec-item"><strong>Floors/Shops:</strong> ${p.floorsShops}</div><div class="spec-item"><strong>Rooms/Baths:</strong> ${p.roomsBaths}</div><div class="spec-item"><strong>Condition:</strong> ${p.condition} (${p.finish})</div><div class="spec-item"><strong>Utilities:</strong> ${p.utilities}</div><div class="spec-item"><strong>Approach:</strong> ${p.approach}</div><div class="spec-item"><strong>Plan:</strong> ${p.installments}</div></div></div><div><div class="agent-box"><strong>📞 Agent/Ref:</strong> ${p.agentPhone}</div>${contact}</div></div></div>`;
  });
};

window.handleFormSubmit = async (e) => {
  e.preventDefault();
  const pics = document.getElementById("pictures")?.files;
  if (!pics || pics.length < 3) return alert("Select at least 3 pictures.");
  const btn = e.target.querySelector("button[type='submit']");
  btn.disabled = true; btn.innerText = "Uploading & Saving...";
  try {
    const images = [];
    for (let i = 0; i < pics.length; i++) images.push(await uploadToCloudinary(pics[i]));
    const mf = document.getElementById("mapScreenshot")?.files[0], vf = document.getElementById("videoClip")?.files[0];
    const mapShotUrl = mf ? await uploadToCloudinary(mf) : "", videoUrl = vf ? await uploadToCloudinary(vf) : "";
    const utilities = Array.from(document.querySelectorAll(".util-chk:checked")).map(c => c.value).join(", ") || "Standard";
    const g = id => document.getElementById(id)?.value || "N/A";
    await addDoc(collection(db, "properties"), { id: "ACE-" + Math.floor(1000 + Math.random() * 9000), role: g("role"), category: g("category"), road: g("road"), demand: g("demand"), rent: g("rent"), installments: g("installments"), area: g("area"), coveredArea: g("coveredArea"), condition: g("condition"), floorsShops: g("floorsShops"), roomsBaths: g("roomsBaths"), finish: g("finish"), approach: g("approach"), qualities: g("qualities"), utilities, mapUrl: g("mapUrl"), images, mapShotUrl, videoUrl, agentPhone: g("agentPhone"), ownerPhone: g("ownerPhone"), exactAddress: g("exactAddress"), createdAt: Date.now() });
    alert("Property published globally!"); e.target.reset(); await loadCloudProperties();
  } catch (err) { alert("Error: " + err.message); }
  finally { btn.disabled = false; btn.innerText = "🚀 Publish Property Globally on ACE PROPERTY"; }
};

window.filterProps = (c, b) => { document.querySelectorAll(".filter-btn").forEach(x => x.classList.remove("active")); b?.classList.add("active"); renderListings(c === "All" ? allProperties : allProperties.filter(p => p.category === c)); };
window.searchProps = () => { const q = document.getElementById("search-box").value.toLowerCase(); renderListings(allProperties.filter(p => JSON.stringify(p).toLowerCase().includes(q))); };
//window.openUnlockModal = id => { document.getElementById("selected-prop-id").value = id; document.getElementById("unlock-modal").style.display = "flex"; if (!window.recaptchaVerifier) window.recaptchaVerifier = new RecaptchaVerifier(auth, "recaptcha-container", { size: "normal" }); };
//window.closeModal = () => { document.getElementById("unlock-modal").style.display = "none"; };
//window.sendFirebaseOTP = async () => { const tid = document.getElementById("trx-id").value.trim(), ph = document.getElementById("viewer-phone").value.trim(); if (!tid || !ph.startsWith("+")) return alert("Enter TID & +phone"); try { confirmationResult = await signInWithPhoneNumber(auth, ph, window.recaptchaVerifier); document.getElementById("otp-verify-section").style.display = "block"; alert("OTP sent"); } catch (e) { alert(e.message); } };
window.openUnlockModal = function (docId) {
  document.getElementById("selected-prop-id").value = docId;
  document.getElementById("email-status-msg").innerText = "";
  document.getElementById("unlock-modal").style.display = "flex";
};

window.closeModal = function () {
  document.getElementById("unlock-modal").style.display = "none";
};

// 1. Send Free Verification Link to Buyer's Email
window.sendFreeEmailLink = async function () {
  const tid = document.getElementById("trx-id").value.trim();
  const email = document.getElementById("viewer-email").value.trim();
  const docId = document.getElementById("selected-prop-id").value;
  const btn = document.getElementById("send-email-btn");

  if (!tid || !email.includes("@")) {
    return alert("Please enter both your Payment Transaction ID (TID) and a valid Email address.");
  }

  btn.disabled = true;
  btn.innerText = "Sending Free Verification Link...";

  try {
    const actionCodeSettings = {
      url: "https://github.io",
      handleCodeInApp: true
    };
    await sendSignInLinkToEmail(auth, email, actionCodeSettings);

    // Save pending unlock details locally until buyer clicks the email link
    localStorage.setItem("pending_email", email);
    localStorage.setItem("pending_tid", tid);
    localStorage.setItem("pending_prop_id", docId);

    document.getElementById("email-status-msg").innerText =
      "✅ Verification link sent to " + email + "! Open your email (check Inbox or Spam) and click the link to unlock the Direct Owner phone number.";
  } catch (err) {
    alert("Email Error: " + err.message);
  } finally {
    btn.disabled = false;
    btn.innerText = "📧 Send Free Verification Link to Email";
  }
};

// 2. Automatically Verify & Reveal Owner Contact When Buyer Clicks the Email Link
async function checkEmailLinkReturn() {
  if (!isSignInWithEmailLink(auth, window.location.href)) return;

  let email = localStorage.getItem("pending_email");
  if (!email) {
    email = window.prompt("Please confirm your email address to complete unlocking:");
  }
  const tid = localStorage.getItem("pending_tid") || "EMAIL-VERIFIED";
  const docId = localStorage.getItem("pending_prop_id");

  try {
    await signInWithEmailLink(auth, email, window.location.href);
    if (docId) {
      await addDoc(collection(db, "payment_verifications"), {
        propertyDocId: docId,
        transactionId: tid,
        viewerEmail: email,
        timestamp: Date.now()
      });
      localStorage.setItem("unlocked_" + docId, "true");
    }
    localStorage.removeItem("pending_email");
    localStorage.removeItem("pending_tid");
    localStorage.removeItem("pending_prop_id");
    window.history.replaceState({}, document.title, window.location.pathname);
    alert("✅ Email Verified! Direct Owner phone number & exact address are now unlocked.");
  } catch (err) {
    alert("Verification Error: " + err.message);
  }
}

initSellerMap();
updateVisitors();
checkEmailLinkReturn().then(() => loadCloudProperties());

