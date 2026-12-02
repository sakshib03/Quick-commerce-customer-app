import React, { createContext, useContext, useState } from "react";
import { api } from "../services/api/api";

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);

  const login = async (email, password) => {
    const response = await api.post("/auth/login", { email, password });
    if (response.data.success) {
      const { token: jwtToken, user: userData } = response.data.data;
      setToken(jwtToken);
      setUser(userData);

      api.defaults.headers.common["Authorization"] = `Bearer ${jwtToken}`;
      return { success: true };
    }
    return { success: false, message: "Login failed" };
  };

  const register = async (name, email, password, confirmPassword, phone) => {
    const payload = {
      name,
      email,
      password,
      confirm_password: confirmPassword,
      role_id: 1, // 1=Customer
    };
    if (phone && phone.trim()) {
      payload.phone = phone.trim();
    }
    const response = await api.post("/auth/register", payload);
    return response.data;
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    delete api.defaults.headers.common["Authorization"];
  };

  const isLoggedIn = !!token;

  return (
    <AuthContext.Provider value={{ token, user, login, logout, register, isLoggedIn }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
