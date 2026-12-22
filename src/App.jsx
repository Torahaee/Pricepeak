import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import { ThemeProvider } from "./components/theme-provider.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import { ProtectedRoute } from "./components/ProtectedRoute.jsx";
import { Navbar } from "./components/navigation/Navbar.jsx";

import { LandingPage } from "./pages/LandingPage";
import { ProductAnalysisPage } from "./pages/ProductAnalysis";
import { DashboardPage } from "./pages/Dashboard";
import { PriceComparisonPage } from "./pages/Compare";
import { AuthPage } from "./pages/auth.jsx";

export default function App() {
    return (
        <ThemeProvider defaultTheme="dark" storageKey="pricepeak-theme">
            <AuthProvider>
                <BrowserRouter>
                    <div className="min-h-screen bg-background font-sans antialiased text-foreground selection:bg-primary/30 relative overflow-x-hidden">
                        <Navbar />

                        <main>
                            <Routes>
                                <Route path="/" element={<LandingPage />} />
                                <Route path="/compare" element={<PriceComparisonPage />} />
                                <Route path="/analysis/:id" element={<ProductAnalysisPage />} />
                                <Route path="/auth" element={<AuthPage />} />
                                <Route
                                    path="/dashboard"
                                    element={
                                        <ProtectedRoute>
                                            <DashboardPage />
                                        </ProtectedRoute>
                                    }
                                />
                                <Route path="*" element={<Navigate to="/" replace />} />
                            </Routes>
                        </main>
                    </div>
                </BrowserRouter>
            </AuthProvider>
        </ThemeProvider>
    );
}
