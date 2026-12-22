import React, { useState, useEffect } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import {
    ArrowLeft,
    ExternalLink,
    Heart,
    TrendingDown,
    Loader2,
    AlertCircle,
    CheckCircle2,
} from "lucide-react";

import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { Footer } from "../components/navigation/Footer";
import { useAuth } from "../context/AuthContext";
import { apiRequest, formatINR, toValidPrice } from "../services/api";
import { cn } from "../utils/helpers";

export function ProductAnalysisPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { isInWishlist, toggleWishlist } = useAuth();

    const [product, setProduct] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [savingWishlist, setSavingWishlist] = useState(false);

    useEffect(() => {
        setLoading(true);
        setError("");
        apiRequest(`/api/products/${encodeURIComponent(id)}`)
            .then((data) => setProduct(data))
            .catch((err) => setError(err.message || "Product not found."))
            .finally(() => setLoading(false));
    }, [id]);

    const handleToggleWishlist = async () => {
        if (!product || savingWishlist) return;
        setSavingWishlist(true);
        try {
            await toggleWishlist(product.product_id);
        } catch (err) {
            if (err.requiresAuth) {
                navigate("/auth", { state: { from: `/analysis/${id}` } });
            }
        } finally {
            setSavingWishlist(false);
        }
    };

    const saved = product ? isInWishlist(product.product_id) : false;

    return (
        <div className="relative min-h-screen overflow-hidden pt-28 pb-12 bg-[#f8fafc]">
            <div className="absolute top-0 left-0 w-[500px] h-[500px] bg-violet-500/10 blur-[180px] rounded-full -z-10 pointer-events-none" />
            <div className="absolute bottom-0 right-0 w-[450px] h-[450px] bg-cyan-400/10 blur-[160px] rounded-full -z-10 pointer-events-none" />

            <div className="container mx-auto px-4 md:px-6 max-w-5xl">
                <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
                    <Link
                        to="/compare"
                        className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-violet-700 transition-colors"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        Back to Compare
                    </Link>

                    {product && (
                        <Button
                            type="button"
                            onClick={handleToggleWishlist}
                            disabled={savingWishlist}
                            className={cn(
                                "h-11 px-5 rounded-full font-bold text-sm transition-all",
                                saved
                                    ? "bg-rose-500 text-white hover:bg-rose-600"
                                    : "bg-white border border-slate-200 text-slate-800 hover:border-rose-300 hover:text-rose-600"
                            )}
                        >
                            <Heart className={cn("w-4 h-4 mr-2", saved && "fill-current")} />
                            {saved ? "Saved in Wishlist" : "Save to Wishlist"}
                        </Button>
                    )}
                </div>

                {loading ? (
                    <Card className="p-16 rounded-3xl bg-white border border-slate-200 flex items-center justify-center gap-3 text-slate-500">
                        <Loader2 className="w-6 h-6 animate-spin text-violet-600" />
                        <span className="text-sm font-medium">Loading product details...</span>
                    </Card>
                ) : error || !product ? (
                    <Card className="p-12 rounded-3xl bg-white border border-red-200 text-center">
                        <AlertCircle className="w-8 h-8 text-red-500 mx-auto mb-3" />
                        <h2 className="text-xl font-black text-slate-900 mb-2">Product Not Found</h2>
                        <p className="text-sm text-slate-500 mb-6">{error}</p>
                        <Link
                            to="/compare"
                            className="inline-flex items-center justify-center h-11 px-6 rounded-full bg-violet-600 text-white text-sm font-bold"
                        >
                            Browse All Products
                        </Link>
                    </Card>
                ) : (
                    <div className="space-y-6">
                        <Card className="p-6 md:p-10 rounded-3xl bg-white/90 border border-slate-200/80 shadow-sm">
                            <div className="flex flex-wrap items-center gap-2 mb-4">
                                <Badge className="bg-violet-50 text-violet-700 border border-violet-200 text-xs font-bold rounded-full px-3 py-1">
                                    {product.category_name}
                                </Badge>
                                <Badge className="bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold rounded-full px-3 py-1">
                                    {product.brand}
                                </Badge>
                                <Badge className="bg-amber-50 text-amber-700 border border-amber-200 text-xs font-semibold rounded-full px-3 py-1">
                                    Sample Prices
                                </Badge>
                            </div>

                            <h1 className="text-2xl sm:text-4xl font-black text-slate-900 mb-3">
                                {product.product_name}
                            </h1>
                            {product.description && (
                                <p className="text-slate-600 text-base leading-relaxed mb-6 max-w-3xl">
                                    {product.description}
                                </p>
                            )}

                            <div className="flex flex-wrap items-end gap-4 pt-4 border-t border-slate-100">
                                <div>
                                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">
                                        Lowest Sample Price ({product.cheaper_platform})
                                    </p>
                                    <p className="text-4xl font-black text-emerald-600">
                                        {formatINR(product.best_price)}
                                    </p>
                                </div>
                                {product.savings > 0 && (
                                    <div className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm font-bold mb-1">
                                        <TrendingDown className="w-4 h-4" />
                                        Save {formatINR(product.savings)} ({product.savings_percent}%)
                                    </div>
                                )}
                            </div>
                        </Card>

                        {/* Side-by-side Platform Comparison */}
                        <div className="grid md:grid-cols-2 gap-5">
                            {[
                                {
                                    name: "Amazon",
                                    price: toValidPrice(product.amazon_price),
                                    url: product.amazon_url,
                                    isCheaper:
                                        toValidPrice(product.amazon_price) !== null &&
                                        toValidPrice(product.flipkart_price) !== null &&
                                        toValidPrice(product.amazon_price) < toValidPrice(product.flipkart_price),
                                },
                                {
                                    name: "Flipkart",
                                    price: toValidPrice(product.flipkart_price),
                                    url: product.flipkart_url,
                                    isCheaper:
                                        toValidPrice(product.amazon_price) !== null &&
                                        toValidPrice(product.flipkart_price) !== null &&
                                        toValidPrice(product.flipkart_price) < toValidPrice(product.amazon_price),
                                },
                            ].map((store) => (
                                <Card
                                    key={store.name}
                                    className={cn(
                                        "p-6 rounded-3xl border transition-all",
                                        store.isCheaper
                                            ? "bg-emerald-50/70 border-emerald-300 shadow-md shadow-emerald-500/5"
                                            : "bg-white border-slate-200/80"
                                    )}
                                >
                                    <div className="flex items-center justify-between mb-4">
                                        <h2 className="text-xl font-black text-slate-900">
                                            {store.name}
                                        </h2>
                                        {store.isCheaper && (
                                            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-600 text-white text-xs font-bold">
                                                <CheckCircle2 className="w-3.5 h-3.5" />
                                                Cheaper
                                            </span>
                                        )}
                                    </div>

                                    {store.price !== null ? (
                                        <p className="text-3xl font-black text-slate-900 mb-1">
                                            {formatINR(store.price)}
                                        </p>
                                    ) : (
                                        <p className="text-xl font-bold text-slate-400 mb-1">
                                            Price not available
                                        </p>
                                    )}
                                    <p className="text-xs font-semibold text-amber-700 mb-5">
                                        {store.price !== null
                                            ? "Sample price — check store for live price"
                                            : "No valid price found"}
                                    </p>

                                    {store.price !== null && store.url && (
                                        <a
                                            href={store.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className={cn(
                                                "w-full h-12 rounded-2xl font-bold text-sm inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-95",
                                                store.isCheaper
                                                    ? "bg-emerald-600 text-white"
                                                    : "bg-slate-900 text-white"
                                            )}
                                        >
                                            Search on {store.name}
                                            <ExternalLink className="w-4 h-4" />
                                        </a>
                                    )}
                                </Card>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            <Footer />
        </div>
    );
}
