import React, { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, X, TrendingDown, User, Heart, LogOut } from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import { cn } from "../../utils/helpers";

export function Navbar() {
    const [isScrolled, setIsScrolled] = useState(false);
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

    const location = useLocation();
    const navigate = useNavigate();
    const { user, isAuthenticated, wishlistItems, logout } = useAuth();

    useEffect(() => {
        const handleScroll = () => setIsScrolled(window.scrollY > 10);
        window.addEventListener("scroll", handleScroll);
        return () => window.removeEventListener("scroll", handleScroll);
    }, []);

    useEffect(() => {
        setIsMobileMenuOpen(false);
    }, [location.pathname]);

    const navLinks = [
        { title: "Home", href: "/" },
        { title: "Compare", href: "/compare" },
        { title: "Wishlist", href: "/dashboard" },
    ];

    const handleLogout = () => {
        logout();
        navigate("/");
    };

    return (
        <nav className="fixed top-4 left-0 right-0 z-50 px-4 md:px-6">
            <div className="max-w-6xl mx-auto">
                <div
                    className={cn(
                        "flex items-center justify-between px-4 md:px-6 h-16 rounded-2xl border border-white/20 backdrop-blur-2xl transition-all duration-300",
                        isScrolled
                            ? "bg-white/80 shadow-[0_8px_32px_rgba(0,0,0,0.12)]"
                            : "bg-white/60 shadow-[0_8px_32px_rgba(0,0,0,0.06)]"
                    )}
                >
                    {/* LEFT */}
                    <div className="flex items-center gap-8 md:gap-12">
                        <Link to="/" className="flex items-center gap-2.5 group shrink-0">
                            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 via-purple-500 to-indigo-500 flex items-center justify-center shadow-lg shadow-violet-500/20 transition-transform duration-300 group-hover:scale-105">
                                <TrendingDown className="w-5 h-5 text-white" />
                            </div>
                            <span className="text-xl md:text-2xl font-black tracking-tight text-slate-900">
                                PricePeak
                            </span>
                        </Link>

                        {/* Desktop Nav */}
                        <div className="hidden md:flex items-center gap-7">
                            {navLinks.map((link) => (
                                <Link
                                    key={link.href}
                                    to={link.href}
                                    className={cn(
                                        "text-sm font-semibold transition-all duration-200 relative pb-1 flex items-center gap-1.5",
                                        location.pathname === link.href
                                            ? "text-slate-900"
                                            : "text-slate-500 hover:text-slate-900"
                                    )}
                                >
                                    {link.title}
                                    {link.href === "/dashboard" && isAuthenticated && wishlistItems.length > 0 && (
                                        <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-violet-600 text-white text-[10px] font-bold">
                                            {wishlistItems.length}
                                        </span>
                                    )}
                                    {location.pathname === link.href && (
                                        <span className="absolute bottom-0 left-0 w-full h-[2px] rounded-full bg-gradient-to-r from-violet-500 to-cyan-500" />
                                    )}
                                </Link>
                            ))}
                        </div>
                    </div>

                    {/* RIGHT */}
                    <div className="flex items-center gap-2.5">
                        {isAuthenticated ? (
                            <>
                                <Link
                                    to="/dashboard"
                                    className="hidden sm:inline-flex items-center gap-2 h-9 px-3.5 rounded-full bg-violet-50 border border-violet-200 text-violet-700 text-xs font-bold hover:bg-violet-100 transition-colors"
                                >
                                    <Heart className="w-3.5 h-3.5" />
                                    <span className="max-w-[110px] truncate">{user.name}</span>
                                </Link>
                                <button
                                    type="button"
                                    onClick={handleLogout}
                                    aria-label="Log out"
                                    title="Log out"
                                    className="hidden md:inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-white border border-slate-200 text-slate-700 text-xs font-bold hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-colors"
                                >
                                    <LogOut className="w-3.5 h-3.5" />
                                    Logout
                                </button>
                            </>
                        ) : (
                            <Link
                                to="/auth"
                                className="hidden md:inline-flex items-center gap-2 h-9 px-4 rounded-full bg-gradient-to-r from-violet-600 to-indigo-600 text-white text-xs font-bold shadow-sm hover:opacity-95 transition-opacity"
                            >
                                <User className="w-3.5 h-3.5" />
                                Sign In
                            </Link>
                        )}

                        {/* Mobile Menu Toggle */}
                        <button
                            type="button"
                            aria-label="Toggle menu"
                            aria-expanded={isMobileMenuOpen}
                            className="md:hidden w-10 h-10 rounded-full bg-white/80 border border-slate-200 flex items-center justify-center"
                            onClick={() => setIsMobileMenuOpen((prev) => !prev)}
                        >
                            {isMobileMenuOpen ? (
                                <X className="w-5 h-5 text-slate-900" />
                            ) : (
                                <Menu className="w-5 h-5 text-slate-900" />
                            )}
                        </button>
                    </div>
                </div>

                {/* Mobile Drawer */}
                <AnimatePresence>
                    {isMobileMenuOpen && (
                        <motion.div
                            initial={{ opacity: 0, y: -8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -8 }}
                            transition={{ duration: 0.18 }}
                            className="md:hidden mt-2 rounded-2xl border border-slate-200 bg-white/95 backdrop-blur-2xl shadow-xl p-4 space-y-2"
                        >
                            {navLinks.map((link) => (
                                <Link
                                    key={link.href}
                                    to={link.href}
                                    className={cn(
                                        "flex items-center justify-between px-4 py-3 rounded-xl text-sm font-semibold transition-colors",
                                        location.pathname === link.href
                                            ? "bg-violet-50 text-violet-700"
                                            : "text-slate-700 hover:bg-slate-50"
                                    )}
                                >
                                    <span>{link.title}</span>
                                    {link.href === "/dashboard" && isAuthenticated && (
                                        <span className="text-xs font-bold text-violet-600">
                                            {wishlistItems.length}
                                        </span>
                                    )}
                                </Link>
                            ))}

                            <div className="pt-2 border-t border-slate-100">
                                {isAuthenticated ? (
                                    <button
                                        type="button"
                                        onClick={handleLogout}
                                        className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-bold text-red-600 bg-red-50 hover:bg-red-100 transition-colors"
                                    >
                                        <LogOut className="w-4 h-4" />
                                        Logout ({user.name})
                                    </button>
                                ) : (
                                    <Link
                                        to="/auth"
                                        className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-violet-600 to-indigo-600"
                                    >
                                        <User className="w-4 h-4" />
                                        Sign In / Register
                                    </Link>
                                )}
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </nav>
    );
}
