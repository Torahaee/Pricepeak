import React, { useState } from "react";
import { motion } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";
import { Heart, ExternalLink, TrendingDown, ArrowUpRight } from "lucide-react";

import { Card } from "../ui/Card";
import { Badge } from "../ui/Badge";
import { useAuth } from "../../context/AuthContext";
import { formatINR, toValidPrice } from "../../services/api";
import { cn } from "../../utils/helpers";

export function ProductCard({ product, index = 0 }) {
    const navigate = useNavigate();
    const { isInWishlist, toggleWishlist } = useAuth();
    const [savingWishlist, setSavingWishlist] = useState(false);

    const saved = isInWishlist(product.product_id);
    const amazonPrice = toValidPrice(product.amazon_price);
    const flipkartPrice = toValidPrice(product.flipkart_price);
    const hasBoth = amazonPrice !== null && flipkartPrice !== null;
    const amazonCheaper = hasBoth && amazonPrice < flipkartPrice;
    const flipkartCheaper = hasBoth && flipkartPrice < amazonPrice;
    const savings = hasBoth ? Math.abs(amazonPrice - flipkartPrice) : 0;
    const savingsPercent = hasBoth && savings > 0 ? Math.round((savings / Math.max(amazonPrice, flipkartPrice)) * 1000) / 10 : 0;

    const handleWishlistClick = async (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (savingWishlist) return;

        setSavingWishlist(true);
        try {
            await toggleWishlist(product.product_id);
        } catch (err) {
            if (err.requiresAuth) {
                navigate("/auth", { state: { from: window.location.pathname } });
            }
        } finally {
            setSavingWishlist(false);
        }
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: Math.min(index * 0.03, 0.25) }}
            className="h-full"
        >
            <Card className="group h-full flex flex-col justify-between p-5 rounded-3xl border border-slate-200/80 bg-white/80 backdrop-blur-xl hover:border-violet-300 hover:shadow-[0_12px_32px_rgba(124,58,237,0.08)] transition-all duration-300">
                <div>
                    {/* Header: Category + Wishlist */}
                    <div className="flex items-start justify-between gap-2 mb-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                            <Badge className="bg-violet-50 text-violet-700 border border-violet-200 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full">
                                {product.category_name}
                            </Badge>
                            <Badge
                                className={cn(
                                    "border text-[10px] font-semibold px-2 py-0.5 rounded-full",
                                    product.source === "serper_live"
                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                        : "bg-amber-50 text-amber-700 border-amber-200"
                                )}
                            >
                                {product.source === "serper_live" ? "Live" : "Sample"}
                            </Badge>
                        </div>

                        <button
                            type="button"
                            onClick={handleWishlistClick}
                            disabled={savingWishlist}
                            aria-label={saved ? "Remove from wishlist" : "Add to wishlist"}
                            title={saved ? "Remove from wishlist" : "Save to wishlist"}
                            className={cn(
                                "w-9 h-9 rounded-full border flex items-center justify-center shrink-0 transition-all",
                                saved
                                    ? "bg-rose-50 border-rose-200 text-rose-500"
                                    : "bg-white border-slate-200 text-slate-400 hover:text-rose-500 hover:border-rose-200"
                            )}
                        >
                            <Heart className={cn("w-4 h-4", saved && "fill-current")} />
                        </button>
                    </div>

                    {/* Title & Brand */}
                    <Link to={`/analysis/${product.product_id}`} className="block mb-4">
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                            {product.brand}
                        </p>
                        <h3 className="font-black text-base leading-snug text-slate-900 group-hover:text-violet-700 transition-colors line-clamp-2">
                            {product.product_name}
                        </h3>
                    </Link>

                    {/* Side-by-side Amazon vs Flipkart */}
                    <div className="grid grid-cols-2 gap-2.5 mb-4">
                        <div
                            className={cn(
                                "rounded-2xl p-3 border transition-colors",
                                amazonCheaper
                                    ? "bg-emerald-50/80 border-emerald-300"
                                    : "bg-slate-50 border-slate-200/80"
                            )}
                        >
                            <div className="flex items-center justify-between gap-1 mb-1">
                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-600">
                                    Amazon
                                </span>
                                {amazonCheaper && (
                                    <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-emerald-600 text-white">
                                        Best
                                    </span>
                                )}
                            </div>
                            {amazonPrice !== null ? (
                                <p className={cn("text-sm sm:text-base font-black", amazonCheaper ? "text-emerald-700" : "text-slate-800")}>
                                    {formatINR(amazonPrice)}
                                </p>
                            ) : (
                                <p className="text-xs font-semibold text-slate-400">
                                    Price not available
                                </p>
                            )}
                            {amazonPrice !== null && product.amazon_url && (
                                <a
                                    href={product.amazon_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-[10px] font-bold text-violet-600 hover:underline mt-1"
                                >
                                    View <ExternalLink className="w-2.5 h-2.5" />
                                </a>
                            )}
                        </div>

                        <div
                            className={cn(
                                "rounded-2xl p-3 border transition-colors",
                                flipkartCheaper
                                    ? "bg-emerald-50/80 border-emerald-300"
                                    : "bg-slate-50 border-slate-200/80"
                            )}
                        >
                            <div className="flex items-center justify-between gap-1 mb-1">
                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-600">
                                    Flipkart
                                </span>
                                {flipkartCheaper && (
                                    <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-emerald-600 text-white">
                                        Best
                                    </span>
                                )}
                            </div>
                            {flipkartPrice !== null ? (
                                <p className={cn("text-sm sm:text-base font-black", flipkartCheaper ? "text-emerald-700" : "text-slate-800")}>
                                    {formatINR(flipkartPrice)}
                                </p>
                            ) : (
                                <p className="text-xs font-semibold text-slate-400">
                                    Price not available
                                </p>
                            )}
                            {flipkartPrice !== null && product.flipkart_url && (
                                <a
                                    href={product.flipkart_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-[10px] font-bold text-violet-600 hover:underline mt-1"
                                >
                                    View <ExternalLink className="w-2.5 h-2.5" />
                                </a>
                            )}
                        </div>
                    </div>
                </div>

                {/* Footer: Savings + Details Link */}
                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                    {hasBoth && savings > 0 ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600">
                            <TrendingDown className="w-3.5 h-3.5" />
                            Save {formatINR(savings)} ({savingsPercent}%)
                        </span>
                    ) : hasBoth ? (
                        <span className="text-xs font-semibold text-slate-400">Same price</span>
                    ) : (
                        <span className="text-xs font-semibold text-slate-400">Single store</span>
                    )}

                    <Link
                        to={`/analysis/${product.product_id}`}
                        className="inline-flex items-center gap-1 text-xs font-bold text-violet-600 hover:text-violet-800 transition-colors"
                    >
                        Details
                        <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                </div>
            </Card>
        </motion.div>
    );
}
