const CLOUDINARY_CLOUD_NAME = "tulzvcya";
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

firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();
const auth = firebase.auth();
const googleProvider = new firebase.auth.GoogleAuthProvider();

const userStatus = document.getElementById("userStatus");
const googleLoginBtn = document.getElementById("googleLoginBtn");
const logoutBtn = document.getElementById("logoutBtn");
let currentUser = null;

auth.onAuthStateChanged((user) => {
  currentUser = user;
  if (user) {
    if (userStatus) userStatus.textContent = "Signed in: " + (user.email || user.phoneNumber || user.uid);
    if (googleLoginBtn) googleLoginBtn.style.display = "none";
    if (logoutBtn) logoutBtn.style.display = "inline-block";
  } else {
    if (userStatus) userStatus.textContent = "Not signed in (Guest)";
    if (googleLoginBtn) googleLoginBtn.style.display = "inline-block";
    if (logoutBtn) logoutBtn.style.display = "none";
  }
});

if (googleLoginBtn) {
  googleLoginBtn.addEventListener("click", async () => {
    try {
      await auth.signInWithPopup(googleProvider);
    } catch (err) {
      alert("Sign-in error: " + err.message);
    }
  });
}

if (logoutBtn) {
  logoutBtn.addEventListener("click", () => auth.signOut());
}

const MAPS_BASE = "https://" + "maps." + "google." + "com/maps?q=";
const MAPS_EMBED = "&t=&z=15&ie=UTF8&iwloc=&output=embed";

const $ = (id) => document.getElementById(id);
const partyRole = $("partyRole");
const sellerOnlySection = $("sellerOnlySection");
const picInputs = [$("pic1"), $("pic2"), $("pic3")];
const videoClipInput = $("videoClip");
const installmentsSelect = $("installments");
const installmentDetailsBox = $("installmentDetailsBox");
const addressInput = $("propertyAddress");
const detectLocationBtn = $("detectLocationBtn");
const mapCoordsInput = $("mapCoords");
const liveGoogleMap = $("liveGoogleMap");
const propertyForm = $("propertyEntryForm");
const publishBtn = $("publishBtn");
const listingsGrid = $("listings-grid");
const filterRole = $("filterRole");
const filterCategory = $("filterCategory");
const filterSearch = $("filterSearch");

let allListings = [];

if (liveGoogleMap) liveGoogleMap.src = MAPS_BASE + "Faisalabad,Pakistan" + MAPS_EMBED;

if (partyRole && sellerOnlySection) {
  partyRole.addEventListener("change", () => {
    const isSeller = partyRole.value === "Seller";
    sellerOnlySection.style.display = isSeller ? "block" : "none";
    picInputs.forEach((inp) => { if (inp) inp.required = isSeller; });
  });
}

if (installmentsSelect && installmentDetailsBox) {
  installmentsSelect.addEventListener("change", () => {
    installmentDetailsBox.style.display = installmentsSelect.value.startsWith("Yes") ? "block" : "none";
  });
}

if (addressInput && liveGoogleMap) {
  let timer;
  addressInput.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const q = encodeURIComponent(addressInput.value.trim());
      if (q) liveGoogleMap.src = MAPS_BASE + q + MAPS_EMBED;
    }, 800);
  });
}

if (detectLocationBtn && liveGoogleMap) {
  detectLocationBtn.addEventListener("click", () => {
    if (!navigator.geolocation) return alert("Geolocation not supported.");
    detectLocationBtn.textContent = "Locating...";
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(6);
        const lng = pos.coords.longitude.toFixed(6);
        if (mapCoordsInput) mapCoordsInput.value = `${lat}, ${lng}`;
        liveGoogleMap.src = MAPS_BASE + `${lat},${lng}&t=&z=16&ie=UTF8&iwloc=&output=embed`;
        detectLocationBtn.textContent = "Location Updated";
      },
      () => {
        alert("Allow location access or type the address manually.");
        detectLocationBtn.textContent = "Use My Live GPS Location";
      }
    );
  });
}

async function uploadToCloudinary(file, resourceType) {
  if (!file) return null;
  1. 
	const url = "https://" + "api.cloudinary." + "com/v1_1/" + CLOUDINARY_CLOUD_NAME + "/" + resourceType + "/upload";
  const fd = new FormData();
  fd.append("file", file);
  fd.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
  const res = await fetch(url, { method: "POST", body: fd });
  if (!res.ok) throw new Error("Cloudinary error: " + (await res.text()));
  return (await res.json()).secure_url;
}

db.collection("properties")
  .orderBy("createdAt", "desc")
  .onSnapshot(
    (snap) => {
      allListings = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      if ($("total-count")) $("total-count").textContent = allListings.length;
      if ($("comm-count")) $("comm-count").textContent = allListings.filter((p) => p.category === "Commercial").length;
      if ($("dom-count")) $("dom-count").textContent = allListings.filter((p) => p.category === "Domestic").length;
      if ($("ind-count")) $("ind-count").textContent = allListings.filter((p) => p.category === "Industrial").length;
      renderProperties();
    },
    (err) => {
      if (listingsGrid) listingsGrid.textContent = "Database error: " + err.message;
    }
  );

function renderProperties() {
  if (!listingsGrid) return;
  const rVal = filterRole ? filterRole.value : "all";
  const cVal = filterCategory ? filterCategory.value : "all";
  const sVal = filterSearch ? filterSearch.value.toLowerCase().trim() : "";

  const filtered = allListings.filter((item) => {
    const mRole = rVal === "all" || (item.role || "").toLowerCase() === rVal.toLowerCase();
    const mCat = cVal === "all" || (item.category || "").toLowerCase() === cVal.toLowerCase();
    const mSearch = !sVal || [item.address, item.area, item.road, item.demand, item.city].some((v) => v && String(v).toLowerCase().includes(sVal));
    return mRole && mCat && mSearch;
  });

  if (!filtered.length) {
    listingsGrid.innerHTML = "<p>No properties found. Add a new listing below!</p>";
    return;
  }

  listingsGrid.innerHTML = filtered.map((item) => {
    const rawPhotos = item.photos || item.images || item.imageUrls || [item.pic1, item.pic2, item.pic3];
    const photos = (Array.isArray(rawPhotos) ? rawPhotos : []).filter((u) => typeof u === "string" && u.startsWith("http"));
    const mainImg = photos[0] || "https://placehold.co";

    const publicPhone = item.phone1 || item.agentPhone || item.phone || item.contact || "Not Provided";
    const ownerPhone = item.phone2 || item.ownerPhone || item.directPhone || publicPhone;
    const addrText = item.address || item.location || "Faisalabad";
    const mapQuery = encodeURIComponent(item.coordinates || addrText);
    const mapEmbedSrc = MAPS_BASE + mapQuery + MAPS_EMBED;
    const mapExternalUrl = MAPS_BASE + mapQuery;

    const thumbs = photos.map((src) => `<img src="${src}" class="thumb-img" onclick="this.closest('.media-panel').querySelector('.main-photo').src='${src}'">`).join("");
    const vid = item.videoUrl || item.clipUrl ? `<a href="${item.videoUrl || item.clipUrl}" target="_blank" class="media-pill">Watch Video</a>` : "";
    const inst = item.installments && String(item.installments).startsWith("Yes") ? `<span class="badge badge-inst">Installments: ${item.installmentPlan || "Yes"}</span>` : "";
    const safeAddr = addrText.replace(/'/g, "\\'");

    return `
      <div class="prop-card">
        <div class="media-panel">
          <div>
            <img src="${mainImg}" class="main-photo" alt="Property">
            <div class="thumb-row">${thumbs}</div>
            <iframe src="${mapEmbedSrc}" width="100%" height="130" style="border:0;border-radius:6px;margin-top:8px;" loading="lazy"></iframe>
          </div>
          <div class="media-links">
            ${vid}
            <a href="${mapExternalUrl}" target="_blank" class="media-pill">Full Google Map</a>
          </div>
        </div>
        <div class="data-panel">
          <div>
            <div><span class="badge badge-role">${item.role || "Listing"}</span><span class="badge">${item.category || ""}</span><span class="badge">${item.road || ""}</span>${inst}</div>
            <div class="prop-price">Demand: ${item.demand || item.price || "-"}</div>
            <div class="specs-grid">
              <div class="spec-item"><strong>Area:</strong> ${item.area || "-"}</div>
              <div class="spec-item"><strong>Covered:</strong> ${item.coveredArea || "-"}</div>
              <div class="spec-item"><strong>Floors:</strong> ${item.floors || "-"}</div>
              <div class="spec-item"><strong>Shops:</strong> ${item.shops || "-"}</div>
              <div class="spec-item"><strong>Rooms:</strong> ${item.rooms || "-"}</div>
              <div class="spec-item"><strong>Baths:</strong> ${item.baths || "-"}</div>
              <div class="spec-item"><strong>Kitchens:</strong> ${item.kitchens || "-"}</div>
              <div class="spec-item"><strong>Stores:</strong> ${item.stores || "-"}</div>
              <div class="spec-item"><strong>Condition:</strong> ${item.condition || "-"}</div>
              <div class="spec-item"><strong>Finish:</strong> ${item.tilesPlaster || "-"}</div>
            </div>
            <div style="font-size:13px;color:#334155;">
              ${Array.isArray(item.qualities) && item.qualities.length ? `<div><strong>Utilities:</strong> ${item.qualities.join(", ")}</div>` : ""}
              ${item.approach ? `<div><strong>Approach:</strong> ${item.approach}</div>` : ""}
              ${item.extraQualities ? `<div><strong>Notes:</strong> ${item.extraQualities}</div>` : ""}
            </div>
          </div>
          <div>
            <div class="agent-box"><strong>1st Contact (Public):</strong> <a href="tel:${publicPhone}">${publicPhone}</a></div>
            <div class="locked-box">
              <strong>Direct Owner 2nd Phone & Exact Address:</strong> Protected
              <button type="button" class="btn-unlock" onclick="unlockOwner('${ownerPhone}', '${safeAddr}')">Unlock Direct Owner Contact ($10 / Eq. PKR)</button>
            </div>
          </div>
        </div>
      </div>`;
  }).join("");
}

window.unlockOwner = (phone2, address) => {
  const code = prompt("Send $10 (or eq. PKR) to 03006604229 (JazzCash / EasyPaisa / SadaPay) and enter Transaction ID:");
  if (code && code.trim().length >= 4) alert(`Unlocked!\nDirect Owner Phone: ${phone2}\nExact Address: ${address}`);
  else if (code !== null) alert("Invalid Transaction ID. Contact Helpline +92-300-6604229.");
};

if (filterRole) filterRole.addEventListener("change", renderProperties);
if (filterCategory) filterCategory.addEventListener("change", renderProperties);
if (filterSearch) filterSearch.addEventListener("input", renderProperties);

if (propertyForm) {
  propertyForm.addEventListener("submit", async (e) => {
    e.preventDefault();
	  if (!currentUser) {
		  alert("Please sign in with Google first before publishing a property.");
  		return;
}
      if (publishBtn) {
      publishBtn.disabled = true;
      publishBtn.textContent = "Uploading Photos & Publishing...";
    }

    try {
      const fd = new FormData(propertyForm);
      const photos = (
        await Promise.all(
          picInputs.map((i) =>
            i && i.files && i.files[0] ? uploadToCloudinary(i.files[0], "image") : null
          )
        )
      ).filter(Boolean);

      const videoUrl =
        videoClipInput && videoClipInput.files && videoClipInput.files[0]
          ? await uploadToCloudinary(videoClipInput.files[0], "video")
          : null;

      await db.collection("properties").add({
        role: fd.get("partyRole"),
        category: fd.get("propertyCategory"),
        road: fd.get("roadLocation"),
        demand: fd.get("demandAmount"),
        area: fd.get("totalArea"),
        coveredArea: fd.get("coveredArea"),
        floors: fd.get("floors"),
        shops: fd.get("shops"),
        rooms: fd.get("rooms"),
        baths: fd.get("baths"),
        kitchens: fd.get("kitchens"),
        stores: fd.get("stores"),
        condition: fd.get("condition"),
        tilesPlaster: fd.get("flooringWall"),
        approach: fd.get("approach"),
        qualities: fd.getAll("qualities"),
        extraQualities: fd.get("extraQualities"),
        installments: fd.get("installments"),
        installmentPlan: fd.get("installmentPlan"),
        phone1: fd.get("phone1"),
        phone2: fd.get("phone2"),
        address: fd.get("propertyAddress"),
        coordinates: fd.get("mapCoords"),
        photos: photos,
        videoUrl: videoUrl,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });

      alert("Property Published Live!");
      propertyForm.reset();
      if (sellerOnlySection) sellerOnlySection.style.display = "none";
    } catch (err) {
      alert("Error publishing property: " + err.message);
    } finally {
      if (publishBtn) {
        publishBtn.disabled = false;
        publishBtn.textContent = "Publish Property Live";
      }
    }
  });
}

