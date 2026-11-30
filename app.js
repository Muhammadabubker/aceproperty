<script type="module">
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getFirestore, collection, addDoc, getDocs, doc, getDoc, setDoc, updateDoc, increment, query, orderBy } from "https://gstatic.com/aceproperty-8a02d.firebasestorage.app";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-analytics.js";
import { getAuth, RecaptchaVerifier, signInWithPhoneNumber } from "https://gstatic.com/aceproperty-8a02d/authentication.app";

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
const db = getFirestore(app);
const auth = getAuth(app);

</script>

let allProperties = [];
let confirmationResult = null;

async function uploadToCloudinary(file) {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("upload_preset", "aceproperty_unsigned");
  const res = await fetch("https://cloudinary.com", { method: "POST", body: fd });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ? data.error.message : "Cloudinary upload failed");
  return data.secure_url;
}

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
    grid.innerHTML = `<p style="color:red;">Error loading properties: ${err.message}</p>`;
  }
};

window.renderListings = function (list) {
  const grid = document.getElementById("listings-grid");
  if (!grid) return;
  grid.innerHTML = "";

  const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.innerText = val; };
  setTxt("total-count", allProperties.length);
  setTxt("comm-count", allProperties.filter(p => p.category === "Commercial").length);
  setTxt("dom-count", allProperties.filter(p => p.category === "Domestic").length);
  setTxt("ind-count", allProperties.filter(p => p.category === "Industrial").length);

  list.forEach(p => {
    const imgs = p.images || [];
    const unlocked = localStorage.getItem("unlocked_" + p.docId) === "true";
    const contactHtml = unlocked
      ? `<div class="unlocked-box"><strong>✅ Direct Owner:</strong> ${p.ownerPhone}<br><strong>📍 Address:</strong> ${p.exactAddress}</div>`
      : `<div class="locked-box"><strong>🔒 Owner No. & Address Hidden</strong><br>Pay $10 (or PKR) to <b>03006604229</b> or $25 Foreign.<br><button class="btn-unlock" onclick="openUnlockModal('${p.docId}')">Verify Payment & OTP</button></div>`;

    grid.innerHTML += `
      <div class="prop-card">
        <div class="gallery-strip">
          <img src="${imgs[0] || ''}" alt="Photo 1">
          <div class="gallery-side">
            <img src="${imgs[1] || ''}" alt="Photo 2">
            <img src="${imgs[2] || ''}" alt="Photo 3">
          </div>
        </div>
        <div class="prop-body">
          <div><span class="badge badge-role">${p.role}</span> <span class="badge">${p.category}</span> <span class="badge">${p.road}</span></div>
          <div class="prop-price">${p.demand} <small>(Rent: ${p.rent})</small></div>
          <div class="prop-detail"><strong>Location:</strong> ${p.qualities}</div>
          <div class="prop-detail"><strong>Area:</strong> ${p.area} | <strong>Covered:</strong> ${p.coveredArea}</div>
          <div class="prop-detail"><strong>Details:</strong> ${p.floorsShops} | ${p.roomsBaths} | ${p.condition} (${p.finish})</div>
          <div class="prop-detail"><strong>Utilities:</strong> ${p.utilities} | <strong>Plan:</strong> ${p.installments}</div>
          <div class="prop-detail"><a href="${p.mapUrl}" target="_blank">🗺️ Google Map</a> ${p.mapShotUrl ? `| <a href="${p.mapShotUrl}" target="_blank">🖼️ Map Screen</a>` : ""} ${p.videoUrl ? `| <a href="${p.videoUrl}" target="_blank">🎥 Video</a>` : ""}</div>
          <div class="agent-box"><strong>📞 1st Phone (Agent/Ref):</strong> ${p.agentPhone}</div>
          ${contactHtml}
        </div>
      </div>`;
  });
};

window.handleFormSubmit = async function (e) {
  e.preventDefault();
  const picFiles = document.getElementById("pictures").files;
  if (picFiles.length < 3) return alert("Select at least 3 actual pictures.");

  const btn = e.target.querySelector("button[type='submit']");
  btn.disabled = true;
  btn.innerText = "Uploading & Saving...";

  try {
    const imageUrls = [];
    for (let i = 0; i < picFiles.length; i++) imageUrls.push(await uploadToCloudinary(picFiles[i]));

    const mapFile = document.getElementById("mapScreenshot").files[0];
    const mapShotUrl = mapFile ? await uploadToCloudinary(mapFile) : "";

    const vidFile = document.getElementById("videoClip").files[0];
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

window.closeModal = function () { document.getElementById("unlock-modal").style.display = "none"; };

window.sendFirebaseOTP = async function () {
  const tid = document.getElementById("trx-id").value.trim();
  const phone = document.getElementById("viewer-phone").value.trim();
  if (!tid || !phone.startsWith("+")) return alert("Enter Payment TID and phone with + country code.");
  try {
    confirmationResult = await signInWithPhoneNumber(auth, phone, window.recaptchaVerifier);
    document.getElementById("otp-verify-section").style.display = "block";
    alert("OTP sent to " + phone);
  } catch (err) { alert("OTP Error: " + err.message); }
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
  } catch (err) { alert("Invalid OTP code."); }
};

updateVisitors();
loadCloudProperties();
