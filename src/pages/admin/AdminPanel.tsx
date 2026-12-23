import { Routes, Route, useParams } from "react-router-dom";
import AdminLayout from "@/components/admin/AdminLayout";
import { AdminPlaceholder } from "@/components/admin/AdminPage";
import AdminHome from "./AdminHome";
import Upiti from "./Upiti";
import KreirajProjekt from "./KreirajProjekt";
import ProjektiAdmin from "./ProjektiAdmin";
import ProjektDetalji from "./ProjektDetalji";
import Klijenti from "./Klijenti";
import IzvodaciAdmin from "./IzvodaciAdmin";
import PonudeAdmin from "./PonudeAdmin";
import IzradaPonude from "./IzradaPonude";
import PorukeAdmin from "./PorukeAdmin";
import PostavkeKatalog from "./PostavkeKatalog";
import PostavkeIndex from "./PostavkeIndex";
import Analitika from "./Analitika";

// Remount the builder when switching between offers so no state leaks from one into another.
const OfferEditor = () => { const { id } = useParams(); return <IzradaPonude key={id} />; };

const AdminPanel = () => (
  <AdminLayout>
    <Routes>
      <Route index element={<AdminHome />} />
      <Route path="upiti" element={<Upiti />} />
      <Route path="upiti/:requestId/kreiraj-projekt" element={<KreirajProjekt />} />
      <Route path="projekti" element={<ProjektiAdmin />} />
      <Route path="projekti/:id" element={<ProjektDetalji />} />
      <Route path="klijenti" element={<Klijenti />} />
      <Route path="izvodaci" element={<IzvodaciAdmin />} />
      <Route path="ponude" element={<PonudeAdmin />} />
      <Route path="ponude/nova" element={<IzradaPonude key="nova" />} />
      <Route path="ponude/:id/uredi" element={<OfferEditor />} />
      <Route path="racuni" element={<AdminPlaceholder title="Računi" />} />
      <Route path="poruke" element={<PorukeAdmin />} />
      <Route path="analitika" element={<Analitika />} />
      <Route path="postavke" element={<PostavkeIndex />} />
      <Route path="postavke/katalog" element={<PostavkeKatalog />} />
    </Routes>
  </AdminLayout>
);

export default AdminPanel;
