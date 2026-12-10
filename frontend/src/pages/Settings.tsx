import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { User, Mail, Building2, Lock, Save, Bell, Shield, Palette } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { cn, getErrorMessage } from '../lib/utils';

const profileSchema = z.object({
  full_name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  company_name: z.string().optional(),
});

const passwordSchema = z.object({
  current_password: z.string().min(1, 'Current password is required'),
  new_password: z.string().min(12, 'Password must be at least 12 characters'),
  confirm_password: z.string(),
}).refine((data) => data.new_password === data.confirm_password, {
  message: 'Passwords do not match',
  path: ['confirm_password'],
});

type ProfileForm = z.infer<typeof profileSchema>;
type PasswordForm = z.infer<typeof passwordSchema>;

export function Settings() {
  const { user, updateProfile } = useAuth();
  const [activeTab, setActiveTab] = useState<'profile' | 'security' | 'notifications' | 'appearance'>('profile');
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const profileForm = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      full_name: user?.full_name || '',
      email: user?.email || '',
      company_name: user?.company_name || '',
    },
  });

  const passwordForm = useForm<PasswordForm>({
    resolver: zodResolver(passwordSchema),
  });

  const handleProfileSubmit = async (data: ProfileForm) => {
    try {
      await updateProfile(data);
      setMessage({ type: 'success', text: 'Profile updated successfully' });
    } catch (error: any) {
      setMessage({ type: 'error', text: getErrorMessage(error, 'Failed to update profile') });
    }
  };

  const handlePasswordSubmit = async (data: PasswordForm) => {
    try {
      await api.changePassword({
        current_password: data.current_password,
        new_password: data.new_password,
        confirm_password: data.confirm_password,
      });
      setMessage({ type: 'success', text: 'Password changed successfully' });
      passwordForm.reset();
    } catch (error: any) {
      setMessage({ 
        type: 'error', 
        text: getErrorMessage(error, 'Failed to change password')
      });
    }
  };

  const tabs = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'security', label: 'Security', icon: Shield },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'appearance', label: 'Appearance', icon: Palette },
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-secondary-900">Settings</h1>
        <p className="text-secondary-600 mt-1">Manage your account settings and preferences</p>
      </div>

      {message && (
        <div className={cn(
          'p-4 rounded-lg flex items-center gap-3',
          message.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'
        )}>
          <span>{message.text}</span>
          <button onClick={() => setMessage(null)} className="ml-auto text-lg">&times;</button>
        </div>
      )}

      {/* Tab Navigation */}
      <div className="card">
        <div className="border-b border-secondary-200">
          <nav className="flex gap-1 p-1" aria-label="Settings tabs">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={cn(
                    'flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors',
                    activeTab === tab.id
                      ? 'bg-primary-50 text-primary-700'
                      : 'text-secondary-600 hover:text-secondary-900 hover:bg-secondary-50'
                  )}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-6">
          {/* Profile Tab */}
          {activeTab === 'profile' && (
            <form onSubmit={profileForm.handleSubmit(handleProfileSubmit)} className="space-y-6">
              <div>
                <label className="label">Avatar</label>
                <div className="flex items-center gap-4">
                  <div className="w-20 h-20 rounded-full bg-primary-100 flex items-center justify-center">
                    <User className="w-10 h-10 text-primary-600" />
                  </div>
                  <div>
                    <p className="text-secondary-600">Avatar upload coming soon</p>
                    <button type="button" className="btn-outline mt-2 text-sm">Change Avatar</button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="full_name" className="label">Full Name</label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-secondary-400" />
                    <input
                      {...profileForm.register('full_name')}
                      id="full_name"
                      className={cn('input pl-10', profileForm.formState.errors.full_name && 'input-error')}
                    />
                  </div>
                  {profileForm.formState.errors.full_name && (
                    <p className="mt-1.5 text-sm text-red-600">{profileForm.formState.errors.full_name.message}</p>
                  )}
                </div>
                <div>
                  <label htmlFor="email" className="label">Email</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-secondary-400" />
                    <input
                      {...profileForm.register('email')}
                      id="email"
                      type="email"
                      className={cn('input pl-10', profileForm.formState.errors.email && 'input-error')}
                      readOnly
                      disabled
                    />
                  </div>
                  {profileForm.formState.errors.email && (
                    <p className="mt-1.5 text-sm text-red-600">{profileForm.formState.errors.email.message}</p>
                  )}
                  <p className="mt-1.5 text-xs text-secondary-500">Email cannot be changed</p>
                </div>
              </div>

              <div>
                <label htmlFor="company_name" className="label">Company Name</label>
                <div className="relative">
                  <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-secondary-400" />
                  <input
                    {...profileForm.register('company_name')}
                    id="company_name"
                    className="input pl-10"
                  />
                </div>
              </div>

              <div>
                <label className="label">Role</label>
                <p className="text-secondary-900 capitalize">{user?.role}</p>
                <p className="text-sm text-secondary-500 mt-1">Role cannot be changed. Contact support if needed.</p>
              </div>

              <button type="submit" className="btn-primary">
                <Save className="w-4 h-4 mr-2" />
                Save Changes
              </button>
            </form>
          )}

          {/* Security Tab */}
          {activeTab === 'security' && (
            <div className="space-y-6">
              <div className="card p-6">
                <h3 className="text-lg font-semibold text-secondary-900 mb-4">Change Password</h3>
                <form onSubmit={passwordForm.handleSubmit(handlePasswordSubmit)} className="space-y-4">
                  <div>
                    <label htmlFor="current_password" className="label">Current Password</label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-secondary-400" />
                      <input
                        {...passwordForm.register('current_password')}
                        id="current_password"
                        type="password"
                        className={cn('input pl-10', passwordForm.formState.errors.current_password && 'input-error')}
                      />
                    </div>
                    {passwordForm.formState.errors.current_password && (
                      <p className="mt-1.5 text-sm text-red-600">{passwordForm.formState.errors.current_password.message}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="new_password" className="label">New Password</label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-secondary-400" />
                      <input
                        {...passwordForm.register('new_password')}
                        id="new_password"
                        type="password"
                        className={cn('input pl-10', passwordForm.formState.errors.new_password && 'input-error')}
                      />
                    </div>
                    {passwordForm.formState.errors.new_password && (
                      <p className="mt-1.5 text-sm text-red-600">{passwordForm.formState.errors.new_password.message}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="confirm_password" className="label">Confirm New Password</label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-secondary-400" />
                      <input
                        {...passwordForm.register('confirm_password')}
                        id="confirm_password"
                        type="password"
                        className={cn('input pl-10', passwordForm.formState.errors.confirm_password && 'input-error')}
                      />
                    </div>
                    {passwordForm.formState.errors.confirm_password && (
                      <p className="mt-1.5 text-sm text-red-600">{passwordForm.formState.errors.confirm_password.message}</p>
                    )}
                  </div>
                  <button type="submit" className="btn-primary">Update Password</button>
                </form>
              </div>

              <div className="card p-6 border border-yellow-200 bg-yellow-50">
                <h3 className="text-lg font-semibold text-yellow-900 mb-2 flex items-center gap-2">
                  <Shield className="w-5 h-5" />
                  Two-Factor Authentication
                </h3>
                <p className="text-yellow-700 mb-4">Add an extra layer of security to your account.</p>
                <button className="btn-outline" disabled>Enable 2FA (Coming Soon)</button>
              </div>

              <div className="card p-6">
                <h3 className="text-lg font-semibold text-secondary-900 mb-4">Active Sessions</h3>
                <p className="text-secondary-600 mb-4">Manage your active login sessions.</p>
                <div className="border border-secondary-200 rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center">
                        <User className="w-5 h-5 text-primary-600" />
                      </div>
                      <div>
                        <p className="font-medium text-secondary-900">Current Session</p>
                        <p className="text-sm text-secondary-500">Chrome on Windows • Active now</p>
                      </div>
                    </div>
                    <span className="badge badge-success">Current</span>
                  </div>
                </div>
                <button className="btn-outline mt-4">Sign out of all other sessions (Coming Soon)</button>
              </div>
            </div>
          )}

          {/* Notifications Tab */}
          {activeTab === 'notifications' && (
            <div className="space-y-6">
              <div className="card p-6">
                <h3 className="text-lg font-semibold text-secondary-900 mb-4">Email Notifications</h3>
                <div className="space-y-4">
                  {[
                    { id: 'project_updates', label: 'Project Updates', description: 'Get notified when project status changes' },
                    { id: 'clarifications', label: 'New Clarifications', description: 'When clients answer your questions' },
                    { id: 'brief_ready', label: 'Brief Ready', description: 'When AI generates a new brief version' },
                    { id: 'weekly_digest', label: 'Weekly Digest', description: 'Summary of your projects each week' },
                  ].map((item) => (
                    <label key={item.id} className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-secondary-900">{item.label}</p>
                        <p className="text-sm text-secondary-500">{item.description}</p>
                      </div>
                      <input
                        type="checkbox"
                        defaultChecked
                        className="w-5 h-5 text-primary-600 border-secondary-300 rounded focus:ring-primary-500"
                      />
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Appearance Tab */}
          {activeTab === 'appearance' && (
            <div className="space-y-6">
              <div className="card p-6">
                <h3 className="text-lg font-semibold text-secondary-900 mb-4">Theme</h3>
                <div className="grid grid-cols-3 gap-4">
                  {['light', 'dark', 'system'].map((theme) => (
                    <button
                      key={theme}
                      className={cn(
                        'p-4 rounded-lg border-2 transition-all',
                        theme === 'system' ? 'border-primary-500 bg-primary-50' : 'border-secondary-200 hover:border-secondary-300'
                      )}
                    >
                      <div className="text-center capitalize font-medium text-secondary-900">{theme}</div>
                    </button>
                  ))}
                </div>
                <p className="text-sm text-secondary-500 mt-3">Theme selection coming soon</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}