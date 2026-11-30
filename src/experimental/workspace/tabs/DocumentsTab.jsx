import { useState } from 'react';


export default function DocumentsTab({
    selectedDocument,
    setSelectedDocument
}) {
  const categories = [
      'Verträge',
      'Angebote',
      'Rechnungen',
      'Technik',
      'Marketing',
      'Genehmigungen',
      'Sonstiges'
  ];
  const [selectedCategory, setSelectedCategory] =
      useState('Verträge');
  const [documents] = useState([
  {
      id: 1,
      category: 'Technik',
      name: 'Stromplan.pdf',
      uploadedBy: 'Herbert Jud',
      uploadedAt: '25.11.2026',
      size: '2.3 MB'
  },
  {
      id: 2,
      category: 'Technik',
      name: 'Stageplot.pdf',
      uploadedBy: 'Herbert Jud',
      uploadedAt: '26.11.2026',
      size: '1.8 MB'
  }
  ]);
  const filteredDocuments =
      documents.filter(
          doc => doc.category === selectedCategory
      );







  return (
    <div
      style={{
        flex: 1,
        width: '100%',
        minHeight: '600px',
        background: '#081527',
        padding: '24px'
      }}
      >
      <input
        type="text"
        placeholder="🔍 Dokument suchen..."
        style={{
          width: '100%',
          maxWidth: '500px',
          padding: '12px 16px',
          marginBottom: '24px',
          borderRadius: '10px'
        }}
      />

      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
              'repeat(auto-fill,minmax(220px,1fr))',
          gap: '20px'
        }}
       >
        {categories.map(category => (
          <div
            key={category}
            onClick={() => setSelectedCategory(category)}
              style={{
              border:
                  selectedCategory === category
                      ? '1px solid #67e8f9'
                      : '1px solid #1e3a5f'
              ,
              borderRadius: '12px',
              padding: '5px',
              background:
                  selectedCategory === category
                      ? '#103a62'
                      : '#091b30',
              cursor: 'pointer'
            }}
           >
            <h3>{category}</h3>

            <p
              style={{
                color: '#67e8f9',
                fontSize: '13px'
              }}
            >
              {
                documents.filter(
                  doc => doc.category === category
                ).length
              } Dokumente
            </p>
          </div>
        ))}
      </div>

      <div
          style={{
              marginTop: '30px',
              border: '1px solid #1e3a5f',
              borderRadius: '12px',
              padding: '20px',
              minHeight: '300px'
          }}
        >
          <h2>{selectedCategory}</h2>
          <button
            style={{
              marginTop: '12px',
              marginBottom: '20px',
              padding: '10px 16px',
              borderRadius: '10px',
              border: '1px solid #67e8f9',
              background: '#103a62',
              color: '#67e8f9',
              cursor: 'pointer'
            }}
          >
            + Dokument hinzufügen
          </button>
          {filteredDocuments.length === 0 ? (
            <p
              style={{
                  color: '#67e8f9'
              }}
            >
              Keine Dokumente vorhanden
            </p>
          ) : (
            filteredDocuments.map(doc => (
              <div
                  key={doc.id}
                  onClick={() => setSelectedDocument(doc)}
                  draggable
                  onDragStart={(event) => {
                      event.dataTransfer.effectAllowed = 'copyMove';

                      event.dataTransfer.setData(
                          'application/x-gigsda-workspace',
                          JSON.stringify({
                              type: 'document',
                              document: doc
                          })
                      );
                    }}
                    style={{
                    padding: '12px',
                    marginBottom: '10px',
                    border:
                        selectedDocument?.id === doc.id
                            ? '1px solid #67e8f9'
                            : '1px solid rgba(103,232,249,.15)',
                    borderRadius: '8px',
                    cursor: 'pointer'
                  }}
                >
                <div>📄 {doc.name}</div>

                <div
                  style={{
                      fontSize: '12px',
                      color: '#67e8f9'
                  }}
                >
                  {doc.size} • {doc.uploadedAt}
                </div>
              </div>
            ))
          )}

      </div>

    </div>
    
  );
}