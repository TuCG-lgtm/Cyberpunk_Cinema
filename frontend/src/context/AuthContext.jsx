import React, { createContext, useContext, useEffect, useState } from "react";
import { Auth, AuthAPI } from "../api/client";

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(Auth.user);

  useEffect(() => {
    const sync = () => setUser(Auth.user);
    window.addEventListener("auth-change", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("auth-change", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const login = async (identifier, password) => {
    const { token, user } = await AuthAPI.login(identifier, password);
    Auth.save(token, user);
    setUser(user);
    return user;
  };

  const verifyOtp = async (payload) => {
    const { token, user } = await AuthAPI.otpVerify(payload);
    Auth.save(token, user);
    setUser(user);
    return user;
  };

  const verifyFirebase = async (payload) => {
    const { token, user } = await AuthAPI.firebaseVerify(payload);
    Auth.save(token, user);
    setUser(user);
    return user;
  };

  const loginGoogle = async (idToken) => {
    const { token, user } = await AuthAPI.googleVerify({ idToken });
    Auth.save(token, user);
    setUser(user);
    return user;
  };

  const register = async (payload) => {
    const { token, user } = await AuthAPI.register(payload);
    Auth.save(token, user);
    setUser(user);
    return user;
  };

  // after editing the profile: save the fresh token + user
  const updateProfile = async (payload) => {
    const { token, user } = await AuthAPI.updateMe(payload);
    Auth.save(token, user);
    setUser(user);
    return user;
  };

  // store an updated user object (e.g. after an avatar change)
  const saveUser = (u) => {
    Auth.save(Auth.token, u);
    setUser(u);
  };

  // reload the user from the server (picks up new fields like createdAt)
  const refreshUser = async () => {
    try {
      const u = await AuthAPI.me();
      Auth.save(Auth.token, u);
      setUser(u);
    } catch { /* ignore */ }
  };

  const logout = () => {
    Auth.clear();
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, login, register, verifyOtp, verifyFirebase, loginGoogle, updateProfile, refreshUser, saveUser, logout, isManager: user?.role === "MANAGER" }}
    >
      {children}
    </AuthContext.Provider>
  );
}
