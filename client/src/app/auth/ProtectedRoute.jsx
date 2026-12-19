import { Navigate } from 'react-router-dom';
import { useAuth } from './AuthContext.jsx';

export function ProtectedRoute({ roles, children }) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm font-medium text-[#666666]">
        Loading session...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (roles && roles.length > 0 && !roles.includes(user.role)) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-[#F3C5CE] bg-[#FDE8EC] p-6 text-[#A30C2A] edrive-card-shadow">
        <h2 className="text-lg font-bold text-[#171717]">Access Restricted</h2>
        <p className="mt-1 text-sm text-[#666666]">
          Your role (<span className="font-semibold capitalize text-[#C81035]">{user.role.replace('_', ' ')}</span>) does not have access to this page.
        </p>
      </div>
    );
  }
  return children;
}
