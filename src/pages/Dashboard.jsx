import React, { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Heart, TrendingDown, LogOut, Search, ShoppingBag } from "lucide-react";

import { Card } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import { Badge } from "../components/ui/Badge";
import { ProductCard } from "../components/cards/ProductCard";
import { Footer } from "../components/navigation/Footer";
import { useAuth } from "../context/AuthContext";
import { formatINR } from "../services/api";

export function DashboardPage() {
    const navigate = useNavigate();
    const { user, wishlistItems, logout } = useAuth();
    const [filterText, setFilterText] = useState("");

    const filteredWishlist = useMemo(() => {
        const q = filterText.trim().toLowerCase();
        if (!q) return wishlistItems;
        return wishlistItems.filter(
            (item) =>
                item.product_name.toLowerCase().includes(q) ||
                item.brand.toLowerCase().includes(q) ||
                item.category_name.toLowerCase().includes(q)
        );
    }, [wishlistItems, filterText]);

    const totalSavings = useMemo(
        () => wishlistItems.reduce((sum, item) => sum + (Number(item.savings) || 0), 0),
        [wishlistItems]
    );

    const amazonCheaperCount = useMemo(
        () => wishlistItems.filter((item) => item.cheaper_platform === "Amazon").length,
        [wishlistItems]
    );

    const flipkartCheaperCount = useMemo(
        () => wishlistItems.filter((item) => item.cheaper_platform === "Flipkart").length,
        [wishlistItems]
    );

    const handleLogout = () => {
        logout();
        navigate("/");
    };

    return (
        <div className="relative min-h-screen overflow-hidden pt-28 pb-12 bg-[#f8fafc]">
            <div className="absolute top-0 left-0 w-[500px] h-[500px] bg-violet-500/10 blur-[180px] rounded-full -z-10 pointer-events-none" />
            <div className="absolute bottom-0 right-0 w-[450px] h-[450px] bg-cyan-400/10 blur-[160px] rounded-full -z-10 pointer-events-none" />

            <div className="container mx-auto px-4 md:px-6 max-w-6xl">
                {/* HEADER */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10">
                    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
                        <Badge className="mb-3 bg-violet-50 text-violet-700 border border-violet-200 rounded-full px-4 py-1 text-xs font-bold">
                            Signed in as {user?.email}
                        </Badge>
                        <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-slate-900 mb-2">
                            {user?.name}&rsquo;s{" "}
                            <span className="bg-gradient-to-r from-violet-600 via-purple-500 to-cyan-500 bg-clip-text text-transparent">
                                Wishlist
                            </span>
                        </h1>
                        <p className="text-sm sm:text-base text-slate-500">
                            Saved products are stored per user in MySQL. Prices shown are sample prices.
                        </p>
                    </motion.div>

                    <div className="flex flex-wrap items-center gap-3">
                        <Link
                            to="/compare"
                            className="inline-flex items-center gap-2 h-11 px-5 rounded-full bg-gradient-to-r from-violet-600 to-indigo-600 text-white text-sm font-bold shadow-sm hover:opacity-95"
                        >
                            <ShoppingBag className="w-4 h-4" />
                            Browse Products
                        </Link>
                        <button
                            type="button"
                            onClick={handleLogout}
                            className="inline-flex items-center gap-2 h-11 px-5 rounded-full bg-white border border-slate-200 text-slate-700 text-sm font-bold hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-colors"
                        >
                            <LogOut className="w-4 h-4" />
                            Logout
                        </button>
                    </div>
                </div>

                {/* REAL WISHLIST STATS */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-10">
                    <Card className="p-6 rounded-3xl border border-slate-200/80 bg-white/90">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-[10px] uppercase tracking-widest font-black text-slate-400 mb-2">
                                    Saved Products
                                </p>
                                <p className="text-3xl font-black text-slate-900">
                                    {wishlistItems.length}
                                </p>
                            </div>
                            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center">
                                <Heart className="w-6 h-6" />
                            </div>
                        </div>
                    </Card>

                    <Card className="p-6 rounded-3xl border border-slate-200/80 bg-white/90">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-[10px] uppercase tracking-widest font-black text-slate-400 mb-2">
                                    Potential Savings (Sample)
                                </p>
                                <p className="text-3xl font-black text-emerald-600">
                                    {formatINR(totalSavings)}
                                </p>
                            </div>
                            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                                <TrendingDown className="w-6 h-6" />
                            </div>
                        </div>
                    </Card>

                    <Card className="p-6 rounded-3xl border border-slate-200/80 bg-white/90">
                        <p className="text-[10px] uppercase tracking-widest font-black text-slate-400 mb-2">
                            Cheaper Platform Split
                        </p>
                        <p className="text-lg font-black text-slate-900 mt-1">
                            Amazon: {amazonCheaperCount} &nbsp;•&nbsp; Flipkart: {flipkartCheaperCount}
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
                            Across your saved items
                        </p>
                    </Card>
                </div>

                {/* FILTER INSIDE WISHLIST */}
                {wishlistItems.length > 0 && (
                    <div className="mb-6 max-w-md">
                        <div className="relative flex items-center h-12 rounded-full border border-slate-200 bg-white px-4">
                            <Search className="w-4 h-4 text-slate-400 mr-3 shrink-0" />
                            <Input
                                value={filterText}
                                onChange={(e) => setFilterText(e.target.value)}
                                placeholder="Filter your saved products..."
                                className="border-0 bg-transparent focus-visible:ring-0 shadow-none px-0 text-sm"
                            />
                        </div>
                    </div>
                )}

                {/* WISHLIST ITEMS */}
                {wishlistItems.length === 0 ? (
                    <Card className="p-14 rounded-3xl border border-slate-200 bg-white text-center">
                        <div className="w-16 h-16 rounded-full bg-rose-50 text-rose-500 flex items-center justify-center mx-auto mb-5">
                            <Heart className="w-8 h-8" />
                        </div>
                        <h2 className="text-2xl font-black text-slate-900 mb-2">
                            Your wishlist is empty
                        </h2>
                        <p className="text-sm text-slate-500 max-w-md mx-auto mb-6">
                            Browse the product catalog and click the heart icon on any product
                            to save it here for quick comparison.
                        </p>
                        <Link
                            to="/compare"
                            className="inline-flex items-center gap-2 h-11 px-6 rounded-full bg-violet-600 text-white text-sm font-bold hover:bg-violet-700"
                        >
                            Explore Products
                        </Link>
                    </Card>
                ) : filteredWishlist.length === 0 ? (
                    <Card className="p-12 rounded-3xl border border-slate-200 bg-white text-center text-slate-500 text-sm">
                        No saved products match &ldquo;{filterText}&rdquo;.
                    </Card>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {filteredWishlist.map((product, idx) => (
                            <ProductCard key={product.product_id} product={product} index={idx} />
                        ))}
                    </div>
                )}
            </div>

            <Footer />
        </div>
    );
}
