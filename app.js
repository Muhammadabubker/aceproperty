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
  const MAPS_BASE = ["https:/", "https://google.com", "maps?q="].join("/");
  const MAPS_PARAMS = "&t=&z=15&ie=UTF8&iwloc=&output=embed";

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
        const query = encodeURIComponent(addressInput.value.trim());
        if (query) {
          liveGoogleMap.src = MAPS_BASE + query + MAPS_PARAMS;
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
          detectLocationBtn.textContent = "📍 Location Updated";
        },
        () => {
          alert("Unable to retrieve your location. Please allow location access or enter the address manually.");
          detectLocationBtn.textContent = "📍 Use My Live GPS Location";
        }
      );
    });
  }

  if (propertyForm) {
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

      const existingListings = JSON.parse(localStorage.getItem("aceProperties") || "[]");
      existingListings.unshift(listingData);
      localStorage.setItem("aceProperties", JSON.stringify(existingListings));

      alert("Property Published Successfully!");
      propertyForm.reset();
      if (sellerOnlySection) sellerOnlySection.style.display = "none";
    });
  }
});

updateVisitors();
loadCloudProperties();
