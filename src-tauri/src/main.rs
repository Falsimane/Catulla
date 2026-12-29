//! Catulla : la fenêtre et les commandes que l'interface appelle. Tout ce qui touche au projet est dans `coeur`.
mod app;
mod bureau;
mod cadre;
mod documents;
#[cfg(feature = "essais")] mod essais;
mod impression;
mod journal;
mod livre;
mod projet;
mod satellite;
mod voix;
use app::App;
use std::sync::atomic::Ordering;
use tauri::{Emitter, Manager, WindowEvent};
fn main() {
    journal::surveiller();
    let b = tauri::Builder::default().plugin(tauri_plugin_dialog::init()).plugin(cadre::garde()).manage(App::default())
        .setup(|a| {
            bureau::suivre_bureau(a.handle().clone());
            if let Some(w) = a.get_webview_window("main") {
                cadre::sans_barre(&w);
                cadre::relancer(&w);
                satellite::permettre(&w);
                #[cfg(feature = "essais")] essais::console(&w);
            }
            Ok(())
        })
        .on_window_event(|w, e| if let WindowEvent::CloseRequested { api, .. } = e {
            // L'interface enregistre d'abord, puis appelle `quitter`. Une seconde demande ferme sans attendre.
            let a = w.state::<App>();
            if a.prete.load(Ordering::SeqCst) && !a.ferme.swap(true, Ordering::SeqCst) {
                api.prevent_close();
                let _ = w.emit("fermeture", ());
            }
        });
    // Une commande par ligne : l'interface n'appelle que celles-ci.
    macro_rules! cmds { ($($x:tt)*) => { tauri::generate_handler![
        bureau::ouvrir_lien,
        bureau::ouvrir_fichier,
        bureau::choisir_fichiers,
        bureau::dialogue,
        bureau::polices,
        bureau::bureau_sombre,
        cadre::plein_ecran,
        cadre::titre,
        cadre::fenetre,
        cadre::edition,
        documents::lire,
        documents::enregistrer,
        documents::lire_plusieurs,
        documents::operer,
        documents::annuler_operation,
        documents::retablir_operation,
        documents::vider_corbeille,
        documents::supprimer_documents,
        documents::media,
        documents::lire_image,
        documents::deposer_image,
        documents::image,
        documents::galerie,
        documents::importer_media,
        documents::chercher,
        documents::presences,
        documents::nommes,
        documents::citations,
        documents::renvois,
        documents::mots_outils,
        documents::repetitions,
        documents::revisions,
        documents::historique,
        documents::noter_historique,
        documents::exporter_csv,
        documents::prendre_instantanes,
        documents::prendre_instantane,
        documents::instantanes,
        documents::lire_instantane,
        documents::renommer_instantane,
        documents::supprimer_instantane,
        documents::restaurer_instantane,
        documents::versions,
        documents::supprimer_versions,
        documents::verifier,
        documents::correcteur_present,
        documents::suggerer,
        documents::apprendre,
        livre::import_lire,
        livre::importer_scriv,
        livre::import_image,
        livre::exporter,
        livre::formats,
        livre::format_enregistrer,
        livre::format_supprimer,
        livre::format_importer,
        livre::format_exporter,
        livre::compiler_apercu,
        livre::compiler_pages,
        livre::ornement_lire,
        livre::compiler,
        livre::ouvrir_compile,
        projet::lire_preferences,
        projet::ecrire_preferences,
        projet::demarrage,
        projet::existe,
        projet::dates,
        projet::creer_projet,
        projet::creer_depuis,
        projet::ouvrir_projet,
        projet::ouvrir_exercice,
        projet::fermer_projet,
        projet::quitter,
        projet::annuler_fermeture,
        projet::regler,
        projet::relire_externes,
        projet::garder_classeur,
        projet::envoyer_vers_projet,
        projet::reprendre_projet,
        projet::styles_de,
        projet::sauvegarder,
        projet::secourir,
        projet::sauvegarder_vers,
        projet::sauvegardes,
        projet::restaurer_sauvegarde,
        projet::enregistrer_sous,
        projet::modeles_lister,
        projet::modele_apercu,
        projet::modele_enregistrer,
        projet::modele_supprimer,
        projet::modele_importer,
        projet::modele_exporter,
        projet::fiches_fournies,
        journal::signaler,
        journal::journal,
        impression::imprimer,
        impression::imprimer_fiches,
        voix::voix_timbres,
        voix::voix_commencer,
        voix::voix_dire,
        voix::voix_taire,
        $($x)*
    ] } }
    #[cfg(feature = "essais")] let b = b.invoke_handler(cmds![
        essais::essai_satellites,
        essais::essai_croix,
        essais::essai_script,
        essais::essai_touche,
        essais::essai_souris,
        essais::essai_cliche,
        essais::essai_note,
        essais::essai_dialogue,
        essais::essai_taille,
        essais::essai_lire,
        essais::essai_deplacer,
        essais::essai_present,
        essais::essai_fermer,
        essais::essai_fin,
        essais::essai_panique,
        essais::essai_chute
    ]);
    #[cfg(not(feature = "essais"))] let b = b.invoke_handler(cmds![]);
    b.run(tauri::generate_context!()).expect("démarrage");
}
