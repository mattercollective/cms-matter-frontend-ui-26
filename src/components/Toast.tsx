import { useEffect, useState } from 'react';
import { X, AlertCircle } from 'lucide-react';

export interface ToastProps {
	message: string;
	type?: 'error' | 'success' | 'info';
	duration?: number;
	onClose: () => void;
}

export function Toast({ message, type = 'error', duration = 5000, onClose }: ToastProps) {
	const [isVisible, setIsVisible] = useState(true);

	useEffect(() => {
		const timer = setTimeout(() => {
			setIsVisible(false);
			setTimeout(onClose, 300); // Allow fade out animation
		}, duration);

		return () => clearTimeout(timer);
	}, [duration, onClose]);

	const handleClose = () => {
		setIsVisible(false);
		setTimeout(onClose, 300);
	};

	const bgColor = type === 'error' ? 'bg-rose-600' : type === 'success' ? 'bg-emerald-600' : 'bg-blue-600';
	const ringColor = type === 'error' ? 'ring-rose-500/50' : type === 'success' ? 'ring-emerald-500/50' : 'ring-blue-500/50';

	return (
		<div
			className={`fixed top-4 right-4 z-[9999] max-w-md transition-all duration-300 ${
				isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2'
			}`}
		>
			<div className={`${bgColor} ${ringColor} ring-1 rounded-xl shadow-2xl backdrop-blur text-white p-4 flex items-start gap-3`}>
				<AlertCircle className="h-5 w-5 flex-shrink-0 mt-0.5" />
				<div className="flex-1 text-sm leading-relaxed">{message}</div>
				<button
					onClick={handleClose}
					className="flex-shrink-0 hover:bg-white/20 rounded-lg p-1 transition-colors"
				>
					<X className="h-4 w-4" />
				</button>
			</div>
		</div>
	);
}

export function useToast() {
	const [toast, setToast] = useState<{ message: string; type: 'error' | 'success' | 'info'; duration?: number } | null>(null);

	const showToast = (message: string, type: 'error' | 'success' | 'info' = 'error', duration?: number) => {
		setToast({ message, type, duration });
	};

	const ToastComponent = toast ? (
		<Toast message={toast.message} type={toast.type} duration={toast.duration} onClose={() => setToast(null)} />
	) : null;

	return { showToast, ToastComponent };
}
