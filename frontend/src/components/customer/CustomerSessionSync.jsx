import { useEffect, useRef } from "react";
import { useDispatch } from "react-redux";
import { useAuth } from "@/context/AuthContext";
import { fetchCart, resetCartState } from "@/store/cartSlice";
import { fetchWishlist, resetCustomerState } from "@/store/customerSlice";

/**
 * Automatically hydrates Redux cart and wishlist on login / page load
 * and resets customer state cleanly on logout.
 */
export default function CustomerSessionSync() {
  const dispatch = useDispatch();
  const { user, loading } = useAuth();
  const prevUserIdRef = useRef(null);

  useEffect(() => {
    if (loading) return;
    const currentId = user?.id ? String(user.id) : null;

    if (currentId && prevUserIdRef.current !== currentId) {
      prevUserIdRef.current = currentId;
      dispatch(fetchCart());
      dispatch(fetchWishlist());
    } else if (!currentId && prevUserIdRef.current !== null) {
      prevUserIdRef.current = null;
      dispatch(resetCartState());
      dispatch(resetCustomerState());
    }
  }, [user, loading, dispatch]);

  return null;
}
