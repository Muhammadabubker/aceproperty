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
  // 3. Update Live Google Map when address is typed
  let addressTimer;
  addressInput.addEventListener("input", () => {
    clearTimeout(addressTimer);
    addressTimer = setTimeout(() => {
      const query = encodeURIComponent(addressInput.value.trim());
      if (query) {
        liveGoogleMap.src = `https://google.com{query}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
      }
    }, 800);
  });

  // 4. Use Device Live GPS Location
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
        mapCoordsInput.value = `${lat}, ${lng}`;
        liveGoogleMap.src = `https://google.com{lat},${lng}&t=&z=16&ie=UTF8&iwloc=&output=embed`;
        detectLocationBtn.textContent = "📍 Location Updated";
      },
      () => {
        alert("Unable to retrieve your location. Please allow location access or enter the address manually.");
        detectLocationBtn.textContent = "📍 Use My Live GPS Location";
      }
    );
  });
const roleFilter = document.getElementById('userRole');
const typeFilter = document.getElementById('listingType');

function filterProperties(properties) {
  const selectedRole = roleFilter.value;
  const selectedType = typeFilter.value;

  return properties.filter(item => {
    const matchesRole = selectedRole === 'all' || item.role.toLowerCase() === selectedRole;
    const matchesType = selectedType === 'all' || item.category.toLowerCase() === selectedType;
    return matchesRole && matchesType;
  });
}

window.useMyGPSLocation = function () {
  if (!navigator.geolocation) return alert("GPS not supported on this browser.");
  const btn = document.querySelector(".btn-gps");
  if (btn) btn.innerText = "⏳ Detecting...";

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const coords = `${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`;
      const input = document.getElementById("mapUrl");
      if (input) input.value = coords;
      window.updateLiveMapFrame();
      if (btn) btn.innerText = "📍 Use My Current GPS";
    },
    () => {
      if (btn) btn.innerText = "📍 Use My Current GPS";
      alert("Please allow Location in your browser address bar, or type your area name (e.g. Canal Road Faisalabad).");
    },
    { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
  );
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
    const mq = encodeURIComponent(p.mapUrl || p.qualities || "Faisalabad, Pakistan");
    const mapDomain = "maps." + "google.com";
    const mapLink = "https://" + mapDomain + "/maps?q=" + mq;
    const mapEmbed = mapLink + "&t=&z=14&ie=UTF8&iwloc=&output=embed";

    const thumbs = imgs.map((u, i) => `<img src="${u}" class="thumb-img ${i === 0 ? "active" : ""}" onclick="switchMainPhoto(${idx},'${u}',this)">`).join("");
    const contact = unl
      ? `<div class="unlocked-box"><strong>✅ Owner:</strong> <a href="tel:${p.ownerPhone}">${p.ownerPhone}</a><br><strong>📍 Address:</strong> ${p.exactAddress}</div>`
      : `<div class="locked-box"><strong>🔒 Owner No. & Address Hidden</strong> (Pay $10 / PKR to <b>03006604229</b> or $25 Foreign)<br><button class="btn-unlock" onclick="openUnlockModal('${p.docId}')">Verify Payment & OTP</button></div>`;

    grid.innerHTML += `<div class="prop-card"><div class="media-panel"><div><img id="main-photo-${idx}" src="${imgs[0] || ""}" class="main-photo"><div class="thumb-row">${thumbs}</div></div><div class="media-links"><a class="media-pill" href="${mapLink}" target="_blank">🗺️ Open Map</a>${p.mapShotUrl ? `<a class="media-pill" href="${p.mapShotUrl}" target="_blank">🖼️ Map Screen</a>` : ""}${p.videoUrl ? `<a class="media-pill" href="${p.videoUrl}" target="_blank">🎥 Video</a>` : ""}</div></div><div class="data-panel"><div><div><span class="badge badge-role">${p.role}</span> <span class="badge">${p.category}</span> <span class="badge">${p.road}</span> <span class="badge">${p.id}</span></div><div class="prop-price">${p.demand} <small>(Rent: ${p.rent})</small></div><div class="specs-grid"><div class="spec-item"><strong>Location:</strong> ${p.qualities}</div><div class="spec-item"><strong>Area:</strong> ${p.area} (${p.coveredArea})</div><div class="spec-item"><strong>Floors/Shops:</strong> ${p.floorsShops}</div><div class="spec-item"><strong>Rooms/Baths:</strong> ${p.roomsBaths}</div><div class="spec-item"><strong>Condition:</strong> ${p.condition} (${p.finish})</div><div class="spec-item"><strong>Utilities:</strong> ${p.utilities}</div><div class="spec-item"><strong>Approach:</strong> ${p.approach}</div><div class="spec-item"><strong>Plan:</strong> ${p.installments}</div></div><iframe src="${mapEmbed}" style="width:100%; height:145px; border:1px solid #cbd5e1; border-radius:6px; margin-top:8px;" loading="lazy"></iframe></div><div><div class="agent-box"><strong>📞 Agent/Ref:</strong> ${p.agentPhone}</div>${contact}</div></div></div>`;
  });
};
document.addEventListener("DOMContentLoaded", () => {
  const partyRole = document.getElementById("partyRole");
  const sellerOnlySection = document.getElementById("sellerOnlySection");
  const picInputs = [
    document.getElementById("pic1"),
    document.getElementById("pic2"),
    document.getElementById("pic3")
  ];

  const installmentsSelect = document.getElementById("installments");
  const installmentDetailsBox = document.getElementById("installmentDetailsBox");

  const addressInput = document.getElementById("propertyAddress");
  const detectLocationBtn = document.getElementById("detectLocationBtn");
  const mapCoordsInput = document.getElementById("mapCoords");
  const liveGoogleMap = document.getElementById("liveGoogleMap");
  const propertyForm = document.getElementById("propertyEntryForm");

  // 1. Toggle Seller-only fields
  if (partyRole && sellerOnlySection) {
    partyRole.addEventListener("change", () => {
      const isSeller = partyRole.value === "Seller";
      sellerOnlySection.style.display = isSeller ? "block" : "none";
      picInputs.forEach(input => {
        if (input) input.required = isSeller;
      });
    });
  }

  // 2. Toggle Installment Plan details
  if (installmentsSelect && installmentDetailsBox) {
    installmentsSelect.addEventListener("change", () => {
      const hasInstallments = installmentsSelect.value.startsWith("Yes");
      installmentDetailsBox.style.display = hasInstallments ? "block" : "none";
    });
  }

  // 3. Update Live Google Map when address is typed
  if (addressInput && liveGoogleMap) {
    let addressTimer;
    addressInput.addEventListener("input", () => {
      clearTimeout(addressTimer);
      addressTimer = setTimeout(() => {
        const query = encodeURIComponent(addressInput.value.trim());
        if (query) {
          liveGoogleMap.src = `https://google.com{query}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
        }
      }, 800);
    });
  }

  // 4. Use Device Live GPS Location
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
          liveGoogleMap.src = `https://google.com{lat},${lng}&t=&z=16&ie=UTF8&iwloc=&output=embed`;
          detectLocationBtn.textContent = "📍 Location Updated";
        },
        () => {
          alert("Unable to retrieve your location. Please allow location access or enter the address manually.");
          detectLocationBtn.textContent = "📍 Use My Live GPS Location";
        }
      );
    });
  }

  // 5. Handle Publish Button Click
  propertyForm.addEventListener("submit", (e) => {
    e.preventDefault();

    const formData = new FormData(propertyForm);
    const qualities = formData.getAll("qualities");

    const listingData = {
      role: formData.get("partyRole"),
      category: formData.get("propertyCategory"),
      road: formData.get("roadLocation"),
      demand: formData.get("demandAmount"),
      area: formData.get("totalArea"),
      coveredArea: formData.get("coveredArea"),
      floors: formData.get("floors"),
      shops: formData.get("shops"),
      rooms: formData.get("rooms"),
      baths: formData.get("baths"),
      kitchens: formData.get("kitchens"),
      stores: formData.get("stores"),
      condition: formData.get("condition"),
      tilesPlaster: formData.get("flooringWall"),
      approach: formData.get("approach"),
      qualities: qualities,
      extraQualities: formData.get("extraQualities"),
      installments: formData.get("installments"),
      installmentPlan: formData.get("installmentPlan"),
      phone1: formData.get("phone1"),
      phone2: formData.get("phone2"),
      address: formData.get("propertyAddress"),
      coordinates: formData.get("mapCoords"),
      publishedAt: new Date().toLocaleString()
    };

    console.log("Published Property:", listingData);

    // Save to localStorage (or connect to your Firebase / backend database here)
    const existingListings = JSON.parse(localStorage.getItem("aceProperties") || "[]");
    existingListings.unshift(listingData);
    localStorage.setItem("aceProperties", JSON.stringify(existingListings));

    alert("Property Published Successfully!");
    propertyForm.reset();
    sellerOnlySection.style.display = "none";
  });
});

window.filterProps = (c, b) => { document.querySelectorAll(".filter-btn").forEach(x => x.classList.remove("active")); b?.classList.add("active"); renderListings(c === "All" ? allProperties : allProperties.filter(p => p.category === c)); };
window.searchProps = () => { const q = document.getElementById("search-box").value.toLowerCase(); renderListings(allProperties.filter(p => JSON.stringify(p).toLowerCase().includes(q))); };
window.openUnlockModal = function (docId) {
  document.getElementById("selected-prop-id").value = docId;
  document.getElementById("unlock-modal").style.display = "flex";
};

window.closeModal = function () {
  document.getElementById("unlock-modal").style.display = "none";
};

window.verifyWithGoogleAndUnlock = async function () {
  const tid = document.getElementById("trx-id").value.trim();
  const docId = document.getElementById("selected-prop-id").value;
  const btn = document.getElementById("google-verify-btn");

  if (!tid) return alert("Please enter your JazzCash / EasyPaisa / SadaPay Transaction ID (TID) first.");

  btn.disabled = true;
  btn.innerText = "Verifying Google Account...";

  try {
    const provider = new GoogleAuthProvider();
    const result = await signInWithPopup(auth, provider);
    const user = result.user;

    await addDoc(collection(db, "payment_verifications"), {
      propertyDocId: docId,
      transactionId: tid,
      viewerName: user.displayName || "Buyer",
      viewerEmail: user.email,
      viewerUid: user.uid,
      timestamp: Date.now()
    });

    localStorage.setItem("unlocked_" + docId, "true");
    closeModal();
    renderListings(allProperties);
    alert("✅ Verified as " + user.email + "! Direct Owner phone number & exact address are now unlocked.");
  } catch (err) {
    alert("Verification Error: " + err.message);
  } finally {
    btn.disabled = false;
    btn.innerText = "✅ Verify with Google & Unlock Owner No.";
  }
};

updateVisitors();
loadCloudProperties();
