import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { TrendingDown, Mail, Lock, User, ArrowRight, AlertCircle } from "lucide-react";

import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Card } from "../components/ui/Card";
import { useAuth } from "../context/AuthContext";

export function AuthPage() {
    const navigate = useNavigate();
    const location = useLocation();
    const { isAuthenticated, login, register } = useAuth();

    const [mode, setMode] = useState("login"); // "login" | "register"
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [formData, setFormData] = useState({
        name: "",
        email: "",
        password: "",
    });

    const redirectTo = location.state?.from || "/dashboard";
    const isRegister = mode === "register";

    useEffect(() => {
        if (isAuthenticated) {
            navigate(redirectTo, { replace: true });
        }
    }, [isAuthenticated, navigate, redirectTo]);

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
        if (error) setError("");
    };

    const toggleMode = () => {
        setMode((prev) => (prev === "login" ? "register" : "login"));
        setError("");
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError("");

        try {
            if (isRegister) {
                await register(formData.name, formData.email, formData.password);
            } else {
                await login(formData.email, formData.password);
            }
            navigate(redirectTo, { replace: true });
        } catch (err) {
            setError(err.message || "Authentication failed. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center px-4 pt-24 pb-12 relative overflow-hidden bg-[#f8fafc]">
            <div className="absolute top-0 left-0 w-[500px] h-[500px] bg-violet-500/10 rounded-full blur-[180px] -z-10" />
            <div className="absolute bottom-0 right-0 w-[450px] h-[450px] bg-cyan-400/10 rounded-full blur-[160px] -z-10" />

            <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45 }}
                className="w-full max-w-md"
            >
                <div className="text-center mb-8">
                    <Link to="/" className="inline-flex items-center gap-3 mb-5 group">
                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-500 via-purple-500 to-indigo-500 flex items-center justify-center shadow-lg shadow-violet-500/20 group-hover:scale-105 transition-transform">
                            <TrendingDown className="w-6 h-6 text-white" />
                        </div>
                        <span className="text-3xl font-black tracking-tight bg-gradient-to-r from-violet-600 via-purple-500 to-cyan-500 bg-clip-text text-transparent">
                            PricePeak
                        </span>
                    </Link>

                    <h1 className="text-3xl font-black text-slate-900 mb-2">
                        {isRegister ? "Create Account" : "Welcome Back"}
                    </h1>
                    <p className="text-sm text-slate-500">
                        {isRegister
                            ? "Sign up to save products to your personal wishlist."
                            : "Sign in to access your saved wishlist."}
                    </p>
                </div>

                <Card className="p-7 sm:p-8 bg-white/90 backdrop-blur-2xl border border-slate-200/80 rounded-3xl shadow-[0_8px_40px_rgba(0,0,0,0.06)]">
                    <form onSubmit={handleSubmit} className="space-y-5">
                        {error && (
                            <div className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
                                <AlertCircle className="w-4 h-4 shrink-0" />
                                <span>{error}</span>
                            </div>
                        )}

                        {isRegister && (
                            <div className="space-y-1.5">
                                <label className="text-[10px] uppercase tracking-[0.2em] font-black text-slate-500 ml-1">
                                    Full Name
                                </label>
                                <div className="relative">
                                    <User className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    <Input
                                        type="text"
                                        name="name"
                                        value={formData.name}
                                        onChange={handleChange}
                                        placeholder="Your Name"
                                        className="h-12 rounded-2xl bg-slate-50 border-slate-200 pl-11 text-slate-900"
                                        required
                                    />
                                </div>
                            </div>
                        )}

                        <div className="space-y-1.5">
                            <label className="text-[10px] uppercase tracking-[0.2em] font-black text-slate-500 ml-1">
                                Email Address
                            </label>
                            <div className="relative">
                                <Mail className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <Input
                                    type="email"
                                    name="email"
                                    value={formData.email}
                                    onChange={handleChange}
                                    placeholder="name@example.com"
                                    className="h-12 rounded-2xl bg-slate-50 border-slate-200 pl-11 text-slate-900"
                                    required
                                />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-[10px] uppercase tracking-[0.2em] font-black text-slate-500 ml-1">
                                Password
                            </label>
                            <div className="relative">
                                <Lock className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <Input
                                    type="password"
                                    name="password"
                                    value={formData.password}
                                    onChange={handleChange}
                                    placeholder={isRegister ? "At least 6 characters" : "••••••••"}
                                    minLength={isRegister ? 6 : undefined}
                                    className="h-12 rounded-2xl bg-slate-50 border-slate-200 pl-11 text-slate-900"
                                    required
                                />
                            </div>
                        </div>

                        <Button
                            type="submit"
                            disabled={loading}
                            className="w-full h-12 rounded-2xl bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 text-white font-black uppercase tracking-[0.15em] text-xs shadow-lg shadow-violet-500/20 hover:opacity-95"
                        >
                            {loading ? (
                                isRegister ? "Creating Account..." : "Signing In..."
                            ) : (
                                <span className="flex items-center gap-2">
                                    {isRegister ? "Create Account" : "Sign In"}
                                    <ArrowRight className="w-4 h-4" />
                                </span>
                            )}
                        </Button>
                    </form>
                </Card>

                <p className="text-center mt-6 text-sm text-slate-500">
                    {isRegister ? "Already have an account?" : "Don’t have an account?"}{" "}
                    <button
                        type="button"
                        onClick={toggleMode}
                        className="text-violet-600 font-bold hover:underline"
                    >
                        {isRegister ? "Sign In" : "Create One"}
                    </button>
                </p>
            </motion.div>
        </div>
    );
}
