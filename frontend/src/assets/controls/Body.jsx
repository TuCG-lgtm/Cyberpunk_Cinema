import React from "react";
import { BrowserRouter, Route } from "react-router-dom";
import PageTransition from "./PageTransition";
import { LanguageProvider } from "../../context/LanguageContext";
import { AuthProvider } from "../../context/AuthContext";
import { ThemeProvider } from "../../context/ThemeContext";
import Navbar from "./Navbar";
import Homes from "../Page/Homes";
import Products from "../Page/FoodsBeverages";
import Footer from "./Footer";
import Buynow from "../Detailpage/Buynow";
import Offers from "../Page/Offers";
import Locations from "../Page/Locations";
import Login from "../Page/Login";
import MovieDetail from "../Detailpage/MovieDetail";
import Favorites from "../Detailpage/Favorite";
import Contact from "../Page/contact";
import Booking from "../Page/Booking";
import Ticket from "../Page/Ticket";
import MyBookings from "../Page/MyBookings";
import Profile from "../Page/Profile";
import Manager from "../Page/Manager";

function Body() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <LanguageProvider>
        <BrowserRouter>
          <Navbar />

          <PageTransition>
            <Route path="/" element={<Homes />} />
            <Route path="/Products" element={<Products />} />
            <Route path="/products" element={<Products />} />
            <Route path="/offers" element={<Offers />} />
            <Route path="/locations" element={<Locations />} />
            <Route path="/Login" element={<Login />} />
            <Route path="/contact" element={<Contact />} />

            {/* Movie detail */}
            <Route path="/Detail/:id" element={<MovieDetail />} />

            {/* Booking flow: seat picker -> payment -> ticket */}
            <Route path="/booking/:showtimeId" element={<Booking />} />
            <Route path="/buynow/:id" element={<Buynow />} />
            <Route path="/ticket/:bookingId" element={<Ticket />} />
            <Route path="/my-bookings" element={<MyBookings />} />
            <Route path="/profile" element={<Profile />} />

            {/* Favorites */}
            <Route path="/favorites" element={<Favorites />} />

            {/* Manager area */}
            <Route path="/manager" element={<Manager />} />
          </PageTransition>

          <Footer />
        </BrowserRouter>
        </LanguageProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default Body;