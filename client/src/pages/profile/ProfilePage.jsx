import { useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { authService } from '../../services/authService'
import { User, Mail, Phone, Shield, Calendar, Lock, Loader2, Save, Eye, EyeOff } from 'lucide-react'

const ROLE_BADGE = {
  'Admin':           'bg-red-500/15 text-red-400 border border-red-500/30',
  'Project Manager': 'bg-blue-500/15 text-blue-400 border border-blue-500/30',
  'Foreman':         'bg-amber-500/15 text-amber-400 border border-amber-500/30',
  'Worker':          'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30',
}

const InfoRow = ({ icon: Icon, label, value }) => (
  <div className="flex items-center gap-3 py-2.5 border-b border-slate-800 last:border-0">
    <Icon size={15} className="text-slate-500 flex-shrink-0" />
    <span className="text-slate-400 text-sm w-24 flex-shrink-0">{label}</span>
    <span className="text-white text-sm font-medium">{value || '—'}</span>
  </div>
)

const ProfilePage = () => {
  const { user, updateUser } = useAuth()
  const toast = useToast()

  // Profile form
  const [profileForm, setProfileForm] = useState({ name: user?.name || '', phone: user?.phone || '' })
  const [profileErrors, setProfileErrors] = useState({})
  const [savingProfile, setSavingProfile] = useState(false)

  // Password form
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [pwErrors, setPwErrors] = useState({})
  const [savingPw, setSavingPw] = useState(false)
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)

  const handleProfileChange = (e) => {
    const { name, value } = e.target
    setProfileForm((p) => ({ ...p, [name]: value }))
    if (profileErrors[name]) setProfileErrors((p) => ({ ...p, [name]: '' }))
  }

  const handlePwChange = (e) => {
    const { name, value } = e.target
    setPwForm((p) => ({ ...p, [name]: value }))
    if (pwErrors[name]) setPwErrors((p) => ({ ...p, [name]: '' }))
  }

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    const errs = {}
    if (!profileForm.name.trim() || profileForm.name.trim().length < 2) {
      errs.name = 'Name must be at least 2 characters'
    }
    if (Object.keys(errs).length) { setProfileErrors(errs); return }

    setSavingProfile(true)
    try {
      const res = await authService.updateProfile({ name: profileForm.name.trim(), phone: profileForm.phone.trim() })
      updateUser(res.data.data)
      toast.success('Profile updated successfully')
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to update profile')
    } finally {
      setSavingProfile(false)
    }
  }

  const handleChangePassword = async (e) => {
    e.preventDefault()
    const errs = {}
    if (!pwForm.currentPassword) errs.currentPassword = 'Current password is required'
    if (!pwForm.newPassword) errs.newPassword = 'New password is required'
    else if (pwForm.newPassword.length < 6) errs.newPassword = 'Password must be at least 6 characters'
    if (!pwForm.confirmPassword) errs.confirmPassword = 'Please confirm your new password'
    else if (pwForm.newPassword !== pwForm.confirmPassword) errs.confirmPassword = 'Passwords do not match'
    if (Object.keys(errs).length) { setPwErrors(errs); return }

    setSavingPw(true)
    try {
      await authService.changePassword({
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
        confirmPassword: pwForm.confirmPassword,
      })
      toast.success('Password changed successfully')
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' })
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to change password')
    } finally {
      setSavingPw(false)
    }
  }

  const role = user?.role || 'Worker'
  const badgeClass = ROLE_BADGE[role] || ROLE_BADGE['Worker']
  const joinedDate = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
    : '—'

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-white">My Profile</h1>
        <p className="text-slate-400 mt-1">Manage your personal information and account security.</p>
      </div>

      {/* Profile Card */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
        {/* Avatar + identity */}
        <div className="flex items-center gap-5 mb-6 pb-6 border-b border-slate-800">
          <div className="w-16 h-16 rounded-full bg-blue-600/20 border-2 border-blue-600/30 flex items-center justify-center flex-shrink-0">
            <span className="text-blue-400 font-bold text-2xl">
              {user?.name?.charAt(0)?.toUpperCase() || 'U'}
            </span>
          </div>
          <div>
            <h2 className="text-white text-xl font-bold">{user?.name}</h2>
            <p className="text-slate-400 text-sm">{user?.email}</p>
            <span className={`inline-block text-xs font-semibold px-2.5 py-1 rounded-full mt-2 ${badgeClass}`}>
              {role}
            </span>
          </div>
        </div>

        {/* Account info */}
        <h3 className="text-slate-400 text-xs font-semibold uppercase tracking-wider mb-3">Account Information</h3>
        <InfoRow icon={Mail}     label="Email"    value={user?.email} />
        <InfoRow icon={Phone}    label="Phone"    value={user?.phone} />
        <InfoRow icon={Shield}   label="Role"     value={user?.role} />
        <InfoRow icon={Calendar} label="Joined"   value={joinedDate} />
        <InfoRow icon={User}     label="Status"   value={user?.isActive ? '✅ Active' : '🔴 Inactive'} />
      </div>

      {/* Edit Profile */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
        <h3 className="text-white font-semibold mb-4 flex items-center gap-2">
          <User size={16} className="text-blue-400" /> Edit Profile
        </h3>
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div>
            <label htmlFor="profile-name" className="block text-sm font-medium text-slate-300 mb-1.5">Full Name</label>
            <div className="relative">
              <User size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
              <input
                id="profile-name"
                name="name"
                type="text"
                value={profileForm.name}
                onChange={handleProfileChange}
                disabled={savingProfile}
                className={`w-full bg-slate-800 border text-white rounded-lg pl-9 pr-4 py-2.5 text-sm placeholder-slate-600
                  focus:outline-none focus:ring-1 transition-colors
                  ${profileErrors.name ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : 'border-slate-700 focus:border-blue-500 focus:ring-blue-500'}`}
              />
            </div>
            {profileErrors.name && <p className="text-red-400 text-xs mt-1">{profileErrors.name}</p>}
          </div>

          <div>
            <label htmlFor="profile-phone" className="block text-sm font-medium text-slate-300 mb-1.5">Phone Number <span className="text-slate-500">(optional)</span></label>
            <div className="relative">
              <Phone size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
              <input
                id="profile-phone"
                name="phone"
                type="tel"
                value={profileForm.phone}
                onChange={handleProfileChange}
                disabled={savingProfile}
                placeholder="+1 (555) 000-0000"
                className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg pl-9 pr-4 py-2.5 text-sm placeholder-slate-600
                  focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
              />
            </div>
          </div>

          <button
            type="submit"
            id="save-profile"
            disabled={savingProfile}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:bg-blue-600/50
              text-white font-semibold rounded-lg px-5 py-2.5 text-sm transition-colors"
          >
            {savingProfile ? <><Loader2 size={15} className="animate-spin" /> Saving...</> : <><Save size={15} /> Save Changes</>}
          </button>
        </form>
      </div>

      {/* Change Password */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
        <h3 className="text-white font-semibold mb-4 flex items-center gap-2">
          <Lock size={16} className="text-blue-400" /> Change Password
        </h3>
        <form onSubmit={handleChangePassword} className="space-y-4">
          {/* Current password */}
          <div>
            <label htmlFor="current-password" className="block text-sm font-medium text-slate-300 mb-1.5">Current Password</label>
            <div className="relative">
              <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
              <input
                id="current-password"
                name="currentPassword"
                type={showCurrent ? 'text' : 'password'}
                value={pwForm.currentPassword}
                onChange={handlePwChange}
                disabled={savingPw}
                placeholder="Enter current password"
                className={`w-full bg-slate-800 border text-white rounded-lg pl-9 pr-10 py-2.5 text-sm placeholder-slate-600
                  focus:outline-none focus:ring-1 transition-colors
                  ${pwErrors.currentPassword ? 'border-red-500 focus:ring-red-500' : 'border-slate-700 focus:border-blue-500 focus:ring-blue-500'}`}
              />
              <button type="button" onClick={() => setShowCurrent(!showCurrent)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300">
                {showCurrent ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
            {pwErrors.currentPassword && <p className="text-red-400 text-xs mt-1">{pwErrors.currentPassword}</p>}
          </div>

          {/* New password */}
          <div>
            <label htmlFor="new-password" className="block text-sm font-medium text-slate-300 mb-1.5">New Password</label>
            <div className="relative">
              <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
              <input
                id="new-password"
                name="newPassword"
                type={showNew ? 'text' : 'password'}
                value={pwForm.newPassword}
                onChange={handlePwChange}
                disabled={savingPw}
                placeholder="Min. 6 characters"
                className={`w-full bg-slate-800 border text-white rounded-lg pl-9 pr-10 py-2.5 text-sm placeholder-slate-600
                  focus:outline-none focus:ring-1 transition-colors
                  ${pwErrors.newPassword ? 'border-red-500 focus:ring-red-500' : 'border-slate-700 focus:border-blue-500 focus:ring-blue-500'}`}
              />
              <button type="button" onClick={() => setShowNew(!showNew)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300">
                {showNew ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
            {pwErrors.newPassword && <p className="text-red-400 text-xs mt-1">{pwErrors.newPassword}</p>}
          </div>

          {/* Confirm new password */}
          <div>
            <label htmlFor="confirm-new-password" className="block text-sm font-medium text-slate-300 mb-1.5">Confirm New Password</label>
            <div className="relative">
              <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
              <input
                id="confirm-new-password"
                name="confirmPassword"
                type="password"
                value={pwForm.confirmPassword}
                onChange={handlePwChange}
                disabled={savingPw}
                placeholder="Re-enter new password"
                className={`w-full bg-slate-800 border text-white rounded-lg pl-9 pr-4 py-2.5 text-sm placeholder-slate-600
                  focus:outline-none focus:ring-1 transition-colors
                  ${pwErrors.confirmPassword ? 'border-red-500 focus:ring-red-500' : 'border-slate-700 focus:border-blue-500 focus:ring-blue-500'}`}
              />
            </div>
            {pwErrors.confirmPassword && <p className="text-red-400 text-xs mt-1">{pwErrors.confirmPassword}</p>}
          </div>

          <button
            type="submit"
            id="change-password-submit"
            disabled={savingPw}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:bg-blue-600/50
              text-white font-semibold rounded-lg px-5 py-2.5 text-sm transition-colors"
          >
            {savingPw ? <><Loader2 size={15} className="animate-spin" /> Updating...</> : <><Lock size={15} /> Update Password</>}
          </button>
        </form>
      </div>
    </div>
  )
}

export default ProfilePage
