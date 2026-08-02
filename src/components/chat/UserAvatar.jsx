import { useAuth } from '../../hooks/useAuth';

/**
 * User avatar with initials
 */
export default function UserAvatar({ size = 36 }) {
  const { user } = useAuth();
  const initials = user?.name
    ? user.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
    : 'U';

  return (
    <div className="user-avatar-circle" style={{ width: size, height: size }}>
      {initials}
    </div>
  );
}
