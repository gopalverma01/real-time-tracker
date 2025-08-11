const socket = io();
const map = L.map("map").setView([0, 0], 15);


L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: '&copy; OpenStreetMap contributors'
}).addTo(map);

let userMarker = null;
const otherUsers = {};
let routingControl = null;

// Ask user for ride ID
const rideId = prompt("Enter Ride ID (same for passenger & driver):");

// Watch & send location
if (navigator.geolocation) {
    navigator.geolocation.watchPosition(
        (position) => {
            const { latitude, longitude } = position.coords;

            socket.emit("send-location", { latitude, longitude, rideId });

            if (!userMarker) {
                userMarker = L.marker([latitude, longitude], {
                    icon: L.icon({
                        iconUrl: "https://maps.google.com/mapfiles/ms/icons/blue-dot.png",
                        iconSize: [32, 32],
                        iconAnchor: [16, 32]
                    })
                }).addTo(map).bindPopup("You are here");
            } else {
                userMarker.setLatLng([latitude, longitude]);
            }

            map.setView([latitude, longitude]);
        },
        (error) => {
            console.error(error);
            alert("Please allow location access for tracking to work.");
        },
        { enableHighAccuracy: true, timeout: 5000, maximumAge: 0 }
    );
} else {
    alert("Geolocation not supported");
}

// Receive other users' locations
socket.on("receive-location", (data) => {
    const { id, latitude, longitude, rideId: otherRideId } = data;

    if (id === socket.id) return;

    // Update or create marker
    if (otherUsers[id]) {
        otherUsers[id].marker.setLatLng([latitude, longitude]);
    } else {
        otherUsers[id] = {
            rideId: otherRideId,
            marker: L.marker([latitude, longitude], {
                icon: L.icon({
                    iconUrl: "https://maps.google.com/mapfiles/ms/icons/red-dot.png",
                    iconSize: [32, 32],
                    iconAnchor: [16, 32]
                })
            }).addTo(map).bindPopup(`User: ${id}`)
        };
    }

    // Draw route if same ride ID
    if (otherRideId === rideId) {
        if (routingControl) {
            routingControl.setWaypoints([
                userMarker.getLatLng(),
                L.latLng(latitude, longitude)
            ]);
        } else {
            routingControl = L.Routing.control({
                waypoints: [
                    userMarker.getLatLng(),
                    L.latLng(latitude, longitude)
                ],
                routeWhileDragging: false
            }).addTo(map);
        }
    }
});

// Remove disconnected user
socket.on("user-disconnected", (id) => {
    if (otherUsers[id]) {
        map.removeLayer(otherUsers[id].marker);
        delete otherUsers[id];
    }
});
