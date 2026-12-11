import React from 'react';
import ClientShell from "./ClientShell";
import Settings from '../../components/client/Settings';
import { Head, usePage } from '@inertiajs/react';

const ClientDashboardSettings = ({ user }) => {
  const { auth } = usePage().props;
  const fullUser = user || auth?.user;
  
  return (
    <div>
     <Head title="Account Settings" />
     <ClientShell>
     <Settings user={fullUser} />
     </ClientShell>
    </div>
  )
}

export default ClientDashboardSettings;